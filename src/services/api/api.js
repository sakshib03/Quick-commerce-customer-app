import axios from 'axios';

// ─────────────────────────────────────────────────────────────────
//  API Base URL
//
//  🔴 FOR APK / REAL DEVICE: use your computer's LAN IP address.
//     localhost will NOT work on a physical phone — it refers to
//     the phone itself, not your development machine.
//
//  ✅ CURRENT IP:  10.165.195.20  (your Wi-Fi IP as of Nov 2026)
//     If your IP changes, update SERVER_HOST below.
//
//  💡 To find your IP again: run `ipconfig` → look for Wi-Fi IPv4
// ─────────────────────────────────────────────────────────────────

// Use this for running in an APK on a real device / Expo Go on phone:
// const SERVER_HOST = 'http://10.165.195.20:5000';

// Use this only when running in an Android Emulator on the same machine:
// const SERVER_HOST = 'http://10.0.2.2:5000';

// Use this only when testing in a browser (Expo Web):
const SERVER_HOST = 'http://localhost:5000';

const API_BASE_URL = `${SERVER_HOST}/api`;

const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 15000,            // 15 seconds — generous for mobile networks
  headers: {
    'Content-Type': 'application/json',
  },
});

// Helper to build full image URLs from relative backend paths
const getImageUrl = (imagePath) => {
  if (!imagePath) return null;
  if (imagePath.startsWith('http://') || imagePath.startsWith('https://')) {
    return imagePath;
  }
  return `${SERVER_HOST}${imagePath.startsWith('/') ? '' : '/'}${imagePath}`;
};

export { SERVER_HOST, API_BASE_URL, api, getImageUrl };
