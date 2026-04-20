<p align="center"><img width="120" src="./src/public/favicon.png"></p>
<h2 align="center">TRIP</h2>

<p align="center">
  A custom travel map fork built on top of TRIP, focused on Google Maps, Telegram capture, and AI-assisted place logging.
</p>

<div align="center">

[![Sponsor](https://img.shields.io/badge/sponsor-30363D?style=for-the-badge&logo=GitHub-Sponsors)](https://ko-fi.com/itskovacs)
![Status](https://img.shields.io/badge/status-active-success?style=for-the-badge)
[![GitHub Issues](https://img.shields.io/github/issues/itskovacs/trip?style=for-the-badge&color=ededed)](https://github.com/itskovacs/trip/issues)
![Pulls](https://img.shields.io/badge/pulls-125k+-2596be?style=for-the-badge)

</div>

<div align="center">

![TRIP Planning](./.github/screenshot.jpg)

</div>

## 📝 Table of Contents

- 📦 [About](#about)
- 🧩 [Fork Notes](#fork-notes)
- 🌱 [Getting Started](#getting_started)
- 🔐 [Security Notes](#security-notes)
- 📸 [Demo](#demo)
- 📜 [License](#license)

## 📦 About <a name = "about"></a>

TRIP (*Tourism and Recreational Interest Points*) is a self-hostable **minimalist Map tracker** and **Trip planner** to visualize your points of interest (POI) and organize your next adventure details.

This repository is a **custom fork based on [itskovacs/trip](https://github.com/itskovacs/trip)**.
It keeps the core idea of TRIP, but extends it with a different map stack, a different place-entry flow, and a Telegram + AI workflow for faster place capture.

**Core Features:**
- Map and manage POIs on interactive maps
- Plan multi-day trips with detailed itineraries
- Collaborate and share with travel companions
- Use Google Maps as the map provider
- Connect Telegram to capture places from chat messages
- Use an OpenAI-compatible AI provider to parse Telegram messages into structured place records

No telemetry. No tracking. No ads. Free, forever.

See the [📸 demo](#demo) to explore TRIP in action.

<br>

## 🧩 Fork Notes <a name = "fork-notes"></a>

This project is based on [TRIP](https://github.com/itskovacs/trip), originally created by Kovacs and licensed under the MIT License.

This fork is not a minimal cosmetic edit. It adds a different workflow and several functional changes on top of the original project.

### What Was Changed In This Fork

- Replaced the previous Leaflet-based map flow with **Google Maps** integration.
- Added a **preview map mode** with muted background styling and stronger contrast on saved places.
- Simplified the **place creation UI** by removing unused fields and focusing on:
  `visit_start_date`, `visit_end_date`, `visit_start_time`, `visit_end_time`, and `activities`.
- Updated map markers and place presentation for a cleaner custom workflow.
- Added a new **Integrations / Communications** settings area.
- Added **Telegram bot binding** through a generated bind code and webhook flow.
- Added **Telegram connection testing** in the UI.
- Added **AI provider configuration** with common provider/model presets:
  DeepSeek, OpenAI, OpenRouter, Qwen, Moonshot, and custom OpenAI-compatible APIs.
- Added **AI connection testing** from the web UI.
- Added a full **Telegram -> AI -> Place** pipeline:
  a Telegram message can now be parsed into a place record and written directly into the map.
- Added automatic **Google geocoding fallback** when AI extracts a place but not coordinates.
- Cleaned and adjusted multiple UI texts and project metadata for this custom fork.

### Current Custom Workflow

This fork is designed around the following flow:

1. Save or manage places on a Google Map.
2. Connect a Telegram bot from the settings page.
3. Configure an AI provider from the settings page.
4. Send a message in Telegram describing a place you visited.
5. Let the backend parse that message into a structured place record.
6. Automatically write that place into the app map.

Original copyright and license notices are preserved in `LICENSE` and `license.txt`.

<br>

## 🌱 Getting Started <a name = "getting_started"></a>

If you need help, feel free to open a [discussion](https://github.com/itskovacs/trip/discussions).

Deployment is designed to be simple using Docker.

### Option 1: Docker Compose (Recommended)

Clone this repository, then build and run the custom fork locally with Docker Compose.

```bash
git clone https://github.com/ryzechen88/trip.git
cd trip
mkdir -p storage
docker compose up --build -d
```

This builds the image from the code in this repository, so the running container uses **this custom fork**, not the upstream TRIP image.

### Option 2: Docker Run

```bash
git clone https://github.com/ryzechen88/trip.git
cd trip
mkdir -p storage

# Build the image from this repository
docker build -t ryzechen88/trip:local .

# Run the custom fork
docker run -d --name trip -p 8080:8000 -v "$(pwd)/storage:/app/storage" ryzechen88/trip:local
```

If you later publish your own image to GitHub Container Registry or Docker Hub, the installation steps can be simplified to `docker pull` + `docker run`. For now, local build is the correct way to guarantee that users install **your version**.

### Configuration

Refer to the [configuration documentation](https://itskovacs.github.io/trip/docs/getting-started/configuration) to set up OIDC authentication and other settings.

> [!TIP]
> See [Documentation](https://itskovacs.github.io/trip/docs/intro) to learn more.

<br>

## 🔐 Security Notes <a name = "security-notes"></a>

Do not commit runtime data or secrets. The following files and folders should stay local:

- `storage/`
- `*.sqlite`, `*.db`
- `.env`, `.env.*`
- Google Maps API keys
- Telegram bot tokens
- AI provider API keys

The repository includes `.gitignore` and `.dockerignore` rules to reduce the risk of accidentally committing or packaging local secrets.

<br>

## 📸 Demo <a name = "demo"></a>

A demo is available at [itskovacs-trip.netlify.app](https://itskovacs-trip.netlify.app/).

<div align="center">

|         |         |
|:-------:|:-------:|
| ![](./.github/sc_map.jpg) | ![](./.github/sc_map_filters_list.jpg) |
| ![](./.github/sc_trip.jpg) | ![](./.github/sc_trips.jpg) |

</div>

<br>

## 📜 License <a name = "license"></a>

~~TRIP is licensed under the **CC-BY-NC-4.0**. You may use, modify, and share freely with attribution, but **commercial use is strictly prohibited**.~~

In the spirit of free and open-source software, TRIP is now licensed under the MIT License to make it easier to use, modify, and share.

This fork keeps the original MIT license notice. Custom modifications are also intended to be distributed under the MIT License unless stated otherwise.

<br>
