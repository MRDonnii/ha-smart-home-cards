"""Protect Playback: UniFi Protect recordings from a chosen channel for TH Camera Card's player.

Claude AI, 2026-10-26. Home Assistant's own /api/unifiprotect/video view always exports the camera's
high channel (4K here, ~0.9 MB per second), which is too heavy for snappy scrubbing. This adds the
same view with a channel (0 high, 1 medium, 2 low) and an optional timelapse fps, and a list of the
cameras and their channels, reusing the UniFi Protect integration's connection and access checks.

Enable with `protect_playback:` in configuration.yaml.
"""

from __future__ import annotations

from datetime import datetime, timedelta
from http import HTTPStatus
import logging

import aiohttp
from aiohttp import web
from uiprotect.exceptions import ClientError

from homeassistant.components.http import HomeAssistantView
from homeassistant.components.unifiprotect.data import (
    async_get_data_for_nvr_id,
    async_get_ufp_entries,
)
from homeassistant.core import HomeAssistant
from homeassistant.helpers import config_validation as cv
from homeassistant.helpers.typing import ConfigType
from homeassistant.util import dt as dt_util

_LOGGER = logging.getLogger(__name__)

DOMAIN = "protect_playback"
VERSION = "1.1.0"
MAX_SPAN = timedelta(minutes=10)  # the player asks for 10 s pieces; a 3 h 4K export would be ~20 GB through HA
MAX_TIMELAPSE_SPAN = timedelta(hours=3)
SETTLED = timedelta(minutes=2)  # newer pieces may still be written by Protect and are not cached
CONFIG_SCHEMA = cv.empty_config_schema(DOMAIN)


async def async_setup(hass: HomeAssistant, config: ConfigType) -> bool:
    """Register the views."""
    hass.http.register_view(PlaybackCamerasView(hass))
    hass.http.register_view(PlaybackVideoView(hass))
    return True


def _error(message: str, status: HTTPStatus) -> web.Response:
    _LOGGER.debug("Protect Playback %s: %s", status.value, message)
    return web.Response(text=message, status=status)



_CHANNEL_NAMES = ("High", "Medium", "Low")


def _channel(index: int, ch) -> dict:
    """One channel as JSON; newer uiprotect versions dropped some fields (e.g. CameraChannel.name)."""
    get = lambda attr: getattr(ch, attr, None)  # noqa: E731
    width, height = get("width"), get("height")
    name = get("name") or (_CHANNEL_NAMES[index] if index < len(_CHANNEL_NAMES) else None)
    if not name:
        name = f"{width}x{height}" if width and height else f"Channel {get('id') if get('id') is not None else index}"
    return {
        "index": index,
        "name": name,
        "enabled": get("enabled"),
        "width": width,
        "height": height,
        "fps": get("fps"),
        "bitrate": get("bitrate"),
    }

class PlaybackCamerasView(HomeAssistantView):
    """GET /api/protect_playback/cameras – NVRs, cameras and their channels."""

    url = "/api/protect_playback/cameras"
    name = "api:protect_playback:cameras"
    requires_auth = True

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass

    async def get(self, request: web.Request) -> web.Response:
        nvrs = []
        for entry in async_get_ufp_entries(self.hass):
            api = entry.runtime_data.api
            if api.is_public_only:
                continue
            bootstrap = api.bootstrap
            cameras = []
            for camera in bootstrap.cameras.values():
                if not camera.can_read_media(bootstrap.auth_user):
                    continue
                cameras.append(
                    {
                        "id": camera.id,
                        "name": camera.name,
                        "mac": getattr(camera, "mac", None),
                        "channels": [_channel(i, ch) for i, ch in enumerate(camera.channels or [])],
                    }
                )
            nvrs.append({"id": bootstrap.nvr.id, "name": bootstrap.nvr.name, "cameras": cameras})
        return self.json({"version": VERSION, "nvrs": nvrs})


class PlaybackVideoView(HomeAssistantView):
    """GET /api/protect_playback/video/{nvr_id}/{camera_id}/{channel}/{start}/{end}[?fps=4]."""

    url = "/api/protect_playback/video/{nvr_id}/{camera_id}/{channel}/{start}/{end}"
    name = "api:protect_playback:video"
    requires_auth = True

    def __init__(self, hass: HomeAssistant) -> None:
        self.hass = hass

    async def get(
        self,
        request: web.Request,
        nvr_id: str,
        camera_id: str,
        channel: str,
        start: str,
        end: str,
    ) -> web.StreamResponse:
        data = async_get_data_for_nvr_id(self.hass, nvr_id)
        if data is None:
            return _error("Invalid NVR ID", HTTPStatus.NOT_FOUND)
        bootstrap = data.api.bootstrap
        camera = bootstrap.cameras.get(camera_id)
        if camera is None:
            return _error("Invalid camera ID", HTTPStatus.NOT_FOUND)
        if not camera.can_read_media(bootstrap.auth_user):
            return _error("No access to this camera", HTTPStatus.FORBIDDEN)
        try:
            channel_index = int(channel)
        except ValueError:
            return _error("Invalid channel", HTTPStatus.BAD_REQUEST)
        if not 0 <= channel_index < len(camera.channels):
            return _error("Invalid channel", HTTPStatus.BAD_REQUEST)
        try:
            start_dt = datetime.fromisoformat(start)
            end_dt = datetime.fromisoformat(end)
        except ValueError:
            return _error("Invalid start or end", HTTPStatus.BAD_REQUEST)
        if start_dt.tzinfo is None or end_dt.tzinfo is None:
            return _error("start and end need a UTC offset", HTTPStatus.BAD_REQUEST)
        fps: int | None = None
        if "fps" in request.query:
            try:
                fps = max(1, min(60, int(request.query["fps"])))
            except ValueError:
                return _error("Invalid fps", HTTPStatus.BAD_REQUEST)
        limit = MAX_TIMELAPSE_SPAN if fps else MAX_SPAN
        if not timedelta(0) < end_dt - start_dt <= limit:
            return _error(f"The span must be between 0 and {limit}", HTTPStatus.BAD_REQUEST)
        settled = end_dt < dt_util.utcnow() - SETTLED

        response = web.StreamResponse(
            status=200,
            reason="OK",
            headers={"Content-Type": "video/mp4", "Cache-Control": "private, max-age=86400" if settled else "no-store"},
        )

        async def iterator(total: int, chunk: bytes | None) -> None:
            if not response.prepared:
                if total:
                    response.content_length = total
                await response.prepare(request)
            if chunk is not None:
                await response.write(chunk)

        try:
            await camera.get_video(
                start_dt, end_dt, channel_index=channel_index, iterator_callback=iterator, fps=fps
            )
        except ClientError as err:
            if response.prepared:
                return response
            return _error(f"No recording: {err}", HTTPStatus.NOT_FOUND)
        except ConnectionResetError:
            # The player cancels segments it no longer needs while the user scrubs.
            return response
        except (aiohttp.ClientError, TimeoutError) as err:
            if response.prepared:
                return response
            return _error(f"Protect export failed: {err}", HTTPStatus.BAD_GATEWAY)

        if not response.prepared:
            return _error("No recording", HTTPStatus.NOT_FOUND)
        await response.write_eof()
        return response
