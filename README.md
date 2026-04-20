<p align="center"><img width="120" src="./src/public/favicon.png"></p>
<h2 align="center">TRIP</h2>

<p align="center">
  Custom fork with Google Maps, Telegram bot capture, and AI-assisted place creation.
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

This repository is a custom fork of [itskovacs/trip](https://github.com/itskovacs/trip).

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

Custom changes in this fork include:

- Google Maps integration replacing the previous Leaflet map implementation
- Preview map mode with muted map styling and highlighted saved places
- Simplified place creation fields focused on visit date/time and activities
- Telegram bot binding and message webhook handling
- AI provider configuration and connection testing
- Telegram-to-AI-to-place creation workflow

Original copyright and license notices are preserved in `LICENSE` and `license.txt`.

<br>

## 🌱 Getting Started <a name = "getting_started"></a>

If you need help, feel free to open a [discussion](https://github.com/itskovacs/trip/discussions).

Deployment is designed to be simple using Docker.

### Option 1: Docker Compose (Recommended)

Use the `docker-compose.yml` file provided in this repository. No changes are required, though you may customize it to suit your needs.

Run the container:

```bash
docker-compose up -d
```

### Option 2: Docker Run

```bash
# Ensure you have the latest image
docker pull ghcr.io/itskovacs/trip:1

# Run the container
docker run -d -p 8080:8000 -v ./storage:/app/storage ghcr.io/itskovacs/trip:1
```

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

<div align="center">

Made with ❤️ in BZH  

<a href='https://ko-fi.com/itskovacs' target='_blank'><img height='36' style='border:0px;height:36px;' src='https://storage.ko-fi.com/cdn/kofi1.png' border='0' alt='Buy Me a Coffee at ko-fi.com' /></a>  
</div>
