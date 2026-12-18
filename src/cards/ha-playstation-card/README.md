# PlayStation Card

`custom:ha-playstation-card` shows what a PlayStation is playing now, how long it has been on, a timeline of the day, the
last 7 days and a list of what has been played. A button puts the console in rest mode (it asks first).

```yaml
type: custom:ha-playstation-card
name: PlayStation
game: sensor.ps4_game            # required: the running game, "Startskærm", "Hviletilstand" or "Slukket"
console: switch.ps4              # optional: turn_off puts the console in rest mode
active: binary_sensor.ps4_active # optional: on/off history from before the game sensor existed
power_w: sensor.ps4_power        # optional
cost_today: sensor.ps4_cost      # optional
days: 7                          # 2-14, limited by how long the recorder keeps history
embedded: false                  # true = no card frame, for use inside another card
```

## The sensor and the switch

- **`game`** can be read locally from a PS4 without any login: the console answers a `SRCH` request on UDP port 987 with its
  state and the running game. A `command_line` sensor with a small script is enough. Use the states above.
- **`console`** can be the switch from the app [PS5 MQTT](https://github.com/FunkeyFlo/ps5-mqtt) with
  `include_ps4_devices: true`. The console must be linked once in the app before it can be turned off.

Do not use a smart plug as `console`: cutting the power of a running console can damage its data.

The same card is the **PlayStation** tab in `custom:ha-room-studio-card` when a room has
`gaming: { game: sensor.ps4_game, console: switch.ps4 }`.
