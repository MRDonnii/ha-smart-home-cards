# HA Home Front Layout Card

`custom:ha-home-desktop-layout-card-front` is a responsive Home Assistant front page wrapper. It accepts the same `header_cards`, `left_cards`, `right_cards`, `mobile_cards`, and `vertical_cards` configuration as `ha-home-desktop-layout-card`.

The **Samlet forside** toggle is placed under Indstillinger → Dashboard beside Venstre accent. It uses `input_boolean.dashboard_samlet_forside`, so the choice is shared across devices. State changes update layout CSS and inherited theme variables without rebuilding child cards. The unified surface uses the active HA theme, while child card surfaces and shadows become transparent. The classic card layout is used when the helper is off or unavailable.

The front page header can use `custom:ha-home-header-card-front` from the Home Header Card resource. Its unique element name prevents an older bundled header implementation from registering first. In unified mode, the wrapper adds `home-unified` to the header host for a soft lower edge.

On wide screens the desktop layout fits the window height (minus `bottom_gap`, default 110 px for the floating navbar). Below `min_desktop_height` (default 600 px for the layout itself) the cards would be squeezed and cut off at the bottom, so the layout keeps that height, the page scrolls instead, and the bottom gap moves below the layout. `min_desktop_height: 0` always fits the window as before.
