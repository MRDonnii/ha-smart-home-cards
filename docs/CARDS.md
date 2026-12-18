# Card list

All 112 cards in the bundle, grouped like the [README](../README.md). Each card's own folder under `src/cards/` has its source and, for many cards, a README with every option.

## Home overview and people

| Card | Type | What it does |
|---|---|---|
| Home Header Card | `custom:ha-home-header-card` | A wide header with the date and time, the house mode, the current weather and outdoor temperature, and alerts or running robots. |
| Home Status Card | `custom:ha-home-status-card` | A single status tile for one topic such as house energy, car, electricity price, ventilation, pet feeder, security or heating. |
| Home Summary Card | `custom:ha-home-summary-card` | A full house overview for a wall tablet: month-to-date electricity, water and heat use with small day bars, cost and a forecast, room tiles with temperature, humidity and presence, a calendar of upcoming events, and optional robot vacuum icons that move through the rooms. |
| Person Overview Card | `custom:ha-person-overview-card` | Small tiles for each person showing home or away, where they are (city), phone battery, and how far away and how long until they are home. |
| House Mode | `custom:ha-house-mode-card` | Shows and changes the house mode (for example Normal, Quiet, Night, Away, Holiday, Guests) with one button per mode. |
| Person Tracker | `custom:ha-kid-tracker-card` | A full person card with home or away status, current location, distance and travel time, battery level, a step-goal ring, daily and weekly distance and calories, GPS freshness with a refresh button, and phone details such as activity, connection and Wi-Fi. |
| Smart Home Overview | `custom:smart-home-overview-card` | A full home overview page in one card: header with clock and weather, an alert ticker, tiles for power, car, electricity price and pool, security and heating status, live camera tiles, family presence and an electricity price bar chart with today, tomorrow and week views. |
| Family Calendar | `custom:ha-family-calendar-card` | A family calendar with a next-up panel, a today timeline, an agenda view, a week view and an optional school timetable. |
| [Waste Journey – opsætning og helpers](../src/cards/ha-waste-journey-card/README.md) | `custom:ha-waste-journey-card` | An animated waste collection card: toy garbage trucks drive along a road towards the house and the countdown shows days left. |
| TH Home Page | `custom:th-home-card` | A front page in one card: solar and battery today with a sun curve, electricity prices with a chart, climate, security (alarm, lock, doors) and a room list with lights. |
| Pet Care Card | `custom:ha-pet-care-card` | An overview of a pet's automatic feeder and water bowl: water status and battery, feeder mode, daily amount, food container level, and a list of today's meals with status. |
| Pet Nutrition Card | `custom:ha-pet-nutrition-card` | Works out how much food a dog should get per day from its weight, goal and food type. |
| PlayStation Card | `custom:ha-playstation-card` | What a PlayStation is playing now, a timeline of the day, the last 7 days, a list of what has been played, and a button that puts the console in rest mode. |
| Control Center | `custom:ha-control-center-card` | A compact status board for the house: configurable status tiles that show OK or a problem count, plus next waste collection, ambient light switch and backup status. |

## Rooms, lights and climate

| Card | Type | What it does |
|---|---|---|
| Room Overview (classic) | `custom:ha-home-room-overview-card` | A grid of room tiles with temperature, humidity, a small 24-hour temperature trend, and quick light and popup buttons. |
| Room Overview V2 | `custom:ha-home-room-overview-card-v2` | Compact room tiles with temperature, humidity, presence status and a one-tap light button. |
| Room Overview V3 | `custom:ha-home-room-overview-card-v3` | Large room tiles with a glowing background that reacts to light and presence, a brightness slider for the room light, action buttons for extras such as a TV, and a header with house-wide totals. |
| Room Climate Card | `custom:ha-room-climate-card` | The premium room climate view: one tile per room with temperature, target slider, humidity, valve, battery and CO2, a temperature history curve, and summary tiles for average temperature and humidity. |
| Radiator Overview Card | `custom:ha-radiator-overview-card` | Lists rooms with a radiator illustration, current and target temperature, humidity, valve opening and thermostat battery. |
| Radiator and Room Climate Overview v2 | `custom:ha-radiator-overview-card-v2` | Dial tiles per room showing temperature, target, humidity, valve, battery and air quality with a small history curve, plus a whole-house summary of average temperature and how many rooms are heating or have open windows. |
| Temperature and Target Card | `custom:ha-temperature-target-card` | One panel per room with the current temperature, the target set on the thermostat, a 24 hour history graph and quick buttons to change the target or heating mode. |
| Air Quality Card | `custom:ha-air-quality-card` | Shows CO2 and PM2.5 with a combined rating, a short advice line, 24 hour charts with limit lines, and average and peak values. |
| Light Scene | `custom:ha-light-scene-card` | Card for a lighting scene built from helpers: an on/off toggle and, for each lamp, a brightness slider and a colour/preset selector. |
| Light Automation | `custom:ha-light-automation-card` | Controls room-based automatic lighting in one place: a daylight window (mode, planned start and end, sunrise and sunset offsets, manual times) and, per room, presence hold, lux threshold, turn-on delay and dim-before-off settings. |
| TH Lights | `custom:th-lights-card` | A lighting page for phone and tablet: big lamp tiles per room that switch with one tap, a count of lights on, quick buttons with undo, Indoors/Outdoors/Christmas filters and a brightness and colour panel. |
| AC and Heat Pumps | `custom:ha-ac-climate-card` | Card for air conditioners and heat pumps with an animated unit picture, current and target temperature, mode and fan selection, power, heat output, COP, outdoor temperature, humidity and daily energy and cost. |
| AC Temperature Control | `custom:ac-temperature-control-card` | Tiny up/down control for the target temperature of a climate entity, showing the current set point. |
| Heat Pump Overview Card | `custom:ha-heat-pump-overview-card` | An animated overview of several heat pumps or air conditioners. |
| Heating Diagnostics Card | `custom:ha-heating-diagnostics-card` | A per-room diagnosis of the heating system: valve opening, heat output, capacity use, heat loss and cost, with a clear status such as normal, learning or deviating from normal. |

## Heating, ventilation and water

| Card | Type | What it does |
|---|---|---|
| District Heating Unit (Calefa) | `custom:ha-calefa-flow-card` | An animated diagram of a Calefa II district heating unit with live temperatures, flow, valve positions and pump state laid over the unit picture, plus indoor and outdoor temperature, power, pressure, today's energy and cost, a heating versus hot water split and an hourly consumption chart. |
| Calefa Heating Control | `custom:ha-calefa-details-card` | Control and data page for a Calefa district-heating unit: standby, heating curve, return limiter, room comfort profile, advanced switches, meter data and history tabs. |
| Number Control (Calefa) | `custom:calefa-number-control-card` | Large minus/plus control for one number entity with a name, description and icon. |
| District Heating House Card | `custom:ha-fjernvarme-house-card-v2` | An animated house diagram of a district-heating substation: supply and return pipes, the radiator circuit, domestic hot water, valves, flow, power and cooling are drawn with live values. |
| Heat Center Header Card | `custom:ha-heat-center-header-card` | A header with a title and tab buttons (Temperature, Air, District heating and optional extra tabs) that switch between heating dashboard views. |
| Heat Economy Card | `custom:ha-heat-economy-card` | Compares the price of one kWh of heat from a heat pump with district heating and tells which is cheaper right now, with the price difference, break-even price, current COP and outdoor temperature. |
| Heat Insight (District Heating) | `custom:ha-heat-insight-card` | Shows how well a district heating installation cools the water: supply and return temperatures, daily cooling against a target, usage so far and an expected total for the month. |
| Heat Reports | `custom:ha-heat-report-card` | Lists monthly heating reports written by an AI as to-do items, newest first as an expandable card with a status chip and key figure, older months in a collapsible overview. |
| Gas vs District Heating | `custom:ha-gas-savings-card` | Calculates what switching from gas to district heating has saved: heat used from the meter priced as if it still ran on gas, minus what district heating cost. |
| Ventilation Card | `custom:ha-ventilation-card` | Draws a house with a heat-recovery ventilation unit and shows the four air temperatures, fan speeds, heat recovery efficiency, bypass state, CO2, humidity, ventilation level and filter days. |
| Ventilation Details Card | `custom:ha-ventilation-details-card` | A tabbed detail view for a ventilation unit: overview, fans, afterheater, system and history. |
| Ventilation Insight | `custom:ha-ventilation-insight-card` | Shows how a heat-recovery ventilation unit performs: heat recovered and saved, air paths with temperatures, CO2 and humidity against limits, a week of temperatures, filter and bypass state, and month-by-month savings. |
| Ventilation Live Card | `custom:ha-dantherm-live-card` | A live overview of a Dantherm-type ventilation unit: an illustrated unit with air temperatures, heat recovery and bypass, plus fan speeds, ventilation level buttons, indoor climate (CO2, humidity, filter life) and power use. |
| HRV Card | `custom:hrv-card` | A compact animated diagram of a heat-recovery ventilation unit with the four air temperatures (outdoor, supply, extract, exhaust) and small status tiles for efficiency, CO2, room temperature, power, mode, bypass and filter days. |
| Water Meter Card | `custom:ha-water-meter-card` | Shows a water meter with the total reading, an animated gauge of current flow, a 'water is running' message, today's and this month's use and cost, water and meter temperature, heat/cooling energy and gateway info (Wi-Fi signal, firmware). |

## Energy and electricity

| Card | Type | What it does |
|---|---|---|
| Energy Center | `custom:ha-energy-center-card` | A multi-tab energy page: right-now overview with a power ring and cost, a live flow diagram, and tabs for electricity, district heating, water and EV charging with day/week/month/year bar charts. |
| Electricity Overview | `custom:ha-electricity-overview-card` | Current price with a cheap/normal/expensive chip, what the house has cost today and this month, a power flow with house and car, the cheapest hours, a smart-charging suggestion for the car, appliance timing tips and a month-by-month cost list. |
| Electricity Dashboard | `custom:ha-electricity-dashboard-card` | A complete electricity page in one card: current price, today's and tomorrow's price curves, a charging recommendation, live split between house and EV charger, daily energy bars and charging status. |
| Electricity Price Card | `custom:ha-electricity-price-card` | Shows today's, tomorrow's and the coming week's electricity price as a bar chart, with the current price, low/average/high chips and a bar that turns red when prices are very high. |
| Electricity Price Card (new look) | `custom:th-electricity-price-card` | A compact price card with the current price, a price-level badge versus the daily average, a 24 h / 48 h / 7 day curve or bar chart, and a breakdown of the price into spot price, grid tariff, taxes and surcharges. |
| Electricity Price and Power Flow Card | `custom:ha-power-flow-card` | Shows the current electricity price with a price-level badge and the day's price bars, plus a small animated flow from grid to house to car with the house and EV power. |
| Electricity Bill Card | `custom:ha-electricity-bill-card` | Compares a forecast of this month's electricity bill with what you actually paid. |
| Electricity Cost per Month | `custom:ha-elforbrug-kr-card` | Shows what electricity has cost month by month and year by year in kroner, mixing real bills, measured cost and estimates. |
| Electricity History | `custom:ha-elforbrug-historik-card` | Month by month and year by year electricity use for one energy sensor, with key figures (last 12 months, year to date, average, expected next month), a year comparison chart and a year-by-year view. |
| Power Save Mode | `custom:ha-power-save-card` | One page for an electricity-saving mode: an on/off button, level choice (light, medium, high or automatic by price), what each level switches off, a price-based plan with today's and tomorrow's periods, and how much has been saved. |
| Huawei Solar Card | `custom:huawei-solar-card` | A live solar overview in one card: an animated flow between panels, grid, battery, house and EV, string power, today's figures and a 24-hour history, with a second panel for battery status, inverter and charger. |
| TH Energy Page | `custom:th-energy-card` | A full energy dashboard page: live house consumption ring, solar, battery and EV tiles, today's costs and savings, sun path and weather tiles, an energy-flow card, battery towers, inverter status and a 24-hour history. |
| TH Energy Flow | `custom:th-energy-flow-card` | Medallions for solar, grid, battery, home and EV charger connected by lines with moving comets that show where power flows. |
| TH Battery | `custom:th-battery-card` | Battery system page with a big charge percentage, estimated time to full or empty, towers of battery modules with their own level and temperature, per-unit details, balance hints and key settings. |
| Simple Energy Flow | `custom:fb-energy-flow-card` | A plain-language version of the power flow for non-technical users: solar, grid, house and battery boxes with arrows and a sentence that explains what is happening, plus a collapsible help text. |
| Simple Battery Card | `custom:fb-energy-battery-card` | Explains the home battery in everyday words: a battery icon with the charge level, whether it is charging or being used, and how much energy was stored and used today. |
| Simple Energy Today | `custom:fb-energy-today-card` | Today's energy in four bars: produced by solar, used in the house, bought from the grid and sent to the grid, with short explanations. |

## Weather

| Card | Type | What it does |
|---|---|---|
| Weather Card | `custom:ha-weather-card` | A weather page with current conditions, hourly and 7 day forecast, warnings, pollen levels, sun times and UV index, and tabs for radar, wind and lightning maps. |
| Weather Card (new look) | `custom:th-weather-card` | A detailed weather card with a sky-themed background, current temperature and conditions, warnings, rain nowcast, tiles for wind, gusts, humidity, pressure, dew point, visibility and UV, a time-by-time chart for 24 or 48 hours, and detail tabs for pollen and radar. |
| TH Weather Page | `custom:th-weather-page-card` | A weather page with an animated hero, radar and satellite images, a 7-day forecast and a grid of current measurements (wind, gusts, humidity, pressure, UV and more). |
| Weather Charts Card | `custom:ha-weather-charts-card` | A set of weather charts: temperature, precipitation, wind with direction arrows, cloud cover, atmosphere, water level, pressure with humidity, and a 30 day temperature range. |
| Hourly Weather Scroll | `custom:hourly-weather-scroll-card` | A horizontally scrollable strip of the next 24 hours of forecast with icon, temperature, rain chance and wind speed. |
| Weather Studio | `custom:mr-weather-studio-card` | A large weather card with an animated scene, current conditions and short insights, plus tabs for an overview (24-hour chart, hourly strip, 7 days), hour by hour, radar and detailed readings. |

## Security and cameras

| Card | Type | What it does |
|---|---|---|
| Security Center | `custom:ha-security-center-card` | A security overview with an alarm panel showing disarmed, home or away mode (hold a button to switch), lock cards with slide-to-unlock, contact sensors, a count of open windows and doors and an overall secure score. |
| TH Security Page | `custom:th-security-card` | Security page with alarm arm/disarm via a code pad, a lock tile, door contacts and a list of warnings such as an open door, a warm freezer or low printer ink. |
| Alarm Center | `custom:ha-alarm-center-card` | A list of currently active house alarms and faults, built from rules you define (entity, state or numeric comparison, text, priority). |
| Trueguard Status Tile | `custom:ha-trueguard-status-card` | A small status tile for one alarm system: shows if locks are secure, how many doors and windows are open, and the alarm state, in the same style as the home status grid. |
| Doors and Windows | `custom:ha-door-window-card` | Shows every door and window as a card with open or closed state, how often it was opened today, the last opening, how long it has been open and battery level. |
| Camera Hub | `custom:ha-camera-hub-card` | A camera hub with three tabs: a live grid of cameras with detection badges, an event log with thumbnails and video playback, and an NVR system tab with storage, CPU, memory, temperature and disk health. |
| Home Camera | `custom:ha-home-camera-card` | A responsive camera overview that shows one camera feed at a time, with groups that switch automatically (for example when motion is detected) or manually, plus an all-cameras view. |
| Licence Plate Guard | `custom:ha-license-plate-card` | A 14-day history of licence plates seen by a driveway camera, with a large image of the selected event, plate text, confidence, time and a list of the latest events. |
| Person Guard | `custom:ha-person-detection-card` | A 14-day history of people and vehicles detected by outdoor cameras, with a large snapshot, camera name, time and a list of the latest detections. |
| Locked Map | `custom:locked-map-card` | A wrapper around Home Assistant's built-in map card that keeps the map at a fixed position, so you cannot pan it by accident, while zoom controls still work. |

## Cars and charging

| Card | Type | What it does |
|---|---|---|
| Tesla Dashboard | `custom:th-tesla-dashboard-card` | Full dashboard for a Tesla: hero image with battery ring, charging status and plan, location map with history, tyre pressures, trips, economy and last charge, plus a daily consumption chart. |
| Tesla Vehicle Center | `custom:ha-tesla-vehicle-card` | Car centre with tabs for charging, overview, vehicle info, trips and history. |
| Tesla Glance | `custom:ha-tesla-glance-card` | Small card for a front page showing battery level, range, charging state and power, lock, sentry and cabin temperature. |
| EV History | `custom:ha-ev-history-card` | Consumption history of an electric car from EV Ledger: energy and cost per year, month, week and day, when charging happens, and a list of all charges and trips. |
| EV Tyre Sets | `custom:ha-ev-tyre-card` | Tracks tyre sets (summer, winter, all-season): which set is mounted, kilometres, consumption per set compared at the same outdoor temperature, tread depth and wear. |

## Robots, pool and devices

| Card | Type | What it does |
|---|---|---|
| Robot Fleet | `custom:ha-robot-fleet-card` | Tabbed hub that puts several robots (vacuum, mower and others) in one card. |
| Roborock Vacuum | `custom:ha-roborock-vacuum-card` | Detailed control card for a Roborock vacuum: status, battery, area/time/progress of the current clean, consumable life, dock settings, fan speed, mop options and quick-clean buttons. |
| Roborock Room Map | `custom:ha-roborock-room-map-card` | Shows the Roborock integration's live map and lets you tap rooms to pick which ones to clean and in what order. |
| Dreame Vacuum | `custom:ha-dreame-vacuum-card` | Control card for a Dreame robot: live status over a map, battery ring, room selection, cleaning mode choices and tabs for settings, maintenance and statistics. |
| Simple Vacuum | `custom:ha-simple-vacuum-card` | Statistics card for a robot vacuum: battery, bin and tank levels, missions total/successful/failed, success rate, average mission time and battery cycles, with start, pause, stop, dock and locate buttons. |
| Lawn Mower | `custom:ha-lawn-mower-card` | Control card for a robotic mower: state, battery, daily progress, next schedule, rain delay, battery and blade statistics, settings and actions. |
| Bambu Lab Printer Dashboard | `custom:ha-bambulab-dashboard-card` | One page for a Bambu Lab 3D printer: current print, progress, layers, nozzle and bed temperatures, filament trays, fan speeds, power and energy use. |
| Pool Dashboard | `custom:ha-pool-card` | Overview of a pool pump setup: water temperature, pump state and runtime, energy and cost, 7-day history and a temperature forecast. |
| Pool Settings | `custom:ha-pool-settings-card` | Settings page for the pool pump: filter run times, automation switches, comfort temperature, maintenance intervals and the winter blocking period. |
| Pool Temperature Forecast | `custom:pool-forecast-card` | Chart of the expected pool water temperature with an uncertainty band, plus today's and the coming days' weather. |
| Pool History | `custom:pool-history-card` | Daily high and low pool temperature for the last days with the filter pump runtime as bars. |
| Pool Water Quality | `custom:pool-water-quality-card` | Tracks pH and chlorine measurements per day with target ranges and OK/low/high status. |

## Music and speech

| Card | Type | What it does |
|---|---|---|
| Music Card | `custom:ha-music-card` | A Spotify-style music app inside Home Assistant for Music Assistant: home shelves, library, search, album and artist pages, queue, speaker picker and grouping, plus a now-playing bar and full-screen player. |
| Announcement Center | `custom:ha-tts-center-card` | Send text-to-speech announcements now or on a schedule. |

## System and servers

| Card | Type | What it does |
|---|---|---|
| Settings Center | `custom:ha-settings-center-card` | One settings page with tabs for home, light automation, routines, equipment, operations and dashboard. |
| AI Usage | `custom:ha-ai-usage-card` | Shows how much of your AI subscription quota is left per account: remaining percentage for the short session window and the weekly window, reset times, plan, connection state, last update and a refresh button. |
| AI Usage Dashboard | `custom:ai-usage-dashboard-card` | Overview of the 5-hour and weekly usage quotas for one to four ChatGPT or Claude usage accounts, with a ring gauge per account, a detail panel and a comparison row. |
| Kiosk PC | `custom:ha-kiosk-server-card` | Status card for a wall-mounted kiosk computer: online state, CPU, RAM, temperature, uptime, browser status, power use, action buttons (reload, restart, screenshot), and switches for the screen and on-screen keyboard. |
| Unraid Server | `custom:ha-unraid-server-card` | Status card for an Unraid server: array and disk health, running Docker containers and VMs, power use, CPU, RAM, temperature, array usage, versions and parity state, a per-disk usage list, and toggles to start or stop containers and VMs. |
| Ops Status | `custom:ha-ops-status-card` | A short operations summary for Home Assistant: uptime and core/supervisor version, kiosk CPU and memory, last backup state, action buttons and a row of health tiles for things like database, NAS, internet and Zigbee. |
| TH Tech Page | `custom:th-tech-card` | Technical page with power switches for equipment (asking before switching off critical ones), Home Assistant CPU, memory and temperature gauges, a list of relays, printer ink levels and last/next backup. |
| Battery Status | `custom:ha-battery-status-card` | Automatically finds every battery sensor (device class battery) and lists them with level bars, sorted by urgency. |

## Dashboard building blocks

| Card | Type | What it does |
|---|---|---|
| Navigation Bar | `custom:ha-navbar-card` | A bottom navigation bar for dashboards with icon, label and optional badge per route, optional sub-menus per route, and a notification centre. |
| Scroll Stack | `custom:scroll-stack-card` | Stacks several cards vertically and scrolls the stack inside its area when it does not fit, with a configurable gap and padding; on narrow screens it simply grows and the page scrolls. |
| Home Desktop Layout | `custom:ha-home-desktop-layout-card` | A responsive layout card that places other cards in separate compositions for desktop, mobile and portrait screens, so one dashboard view can look right on every device. |
| Home Desktop Layout (front page) | `custom:ha-home-desktop-layout-card-front` | The front page variant of the desktop layout card, with the same desktop, mobile and portrait compositions. |
| Toggle Grid | `custom:ha-toggle-grid-card` | Compact grid of on/off switches with icons and state labels, arranged in one or more columns. |
| Number Grid | `custom:ha-number-grid-card` | Compact grid of number controls with minus/plus buttons, one per entity, with optional units. |
| Text Input | `custom:ha-text-input-card` | Compact one-line card for editing an input_text or text entity. |
| TH Theme | `custom:th-theme-card` | An opt-in dashboard module, not a visible card: a glass look with a gold accent for the navigation bar and a dark glass surface for standard cards on all views. |
| Dashboard Kiosk Mode | `custom:ha-dashboard-kiosk-card` | An opt-in dashboard module, not a visible card: hides the Home Assistant header and sidebar for wall tablets and kiosk screens. |
