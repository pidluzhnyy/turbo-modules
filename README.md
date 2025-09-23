# 📱 NativeStreamer Example

This project demonstrates how to integrate a custom **React Native TurboModule** with event streaming between native code and JavaScript.

## 🚀 Quickstart

### Requirements

- Node.js & Yarn
- Android Studio / Android SDK
- React Native CLI environment set up

### How to run

```sh
yarn install --frozen-lockfile
yarn android:codegen
yarn android
```

## 📂 Project Structure

```
/specs/NativeStreamer.ts   # TurboModule spec and typed event emitter
/Streamer.ts               # Wrapper around native module for easy usage
```

## 🛠 Notes

- The run steps above are **Android-focused**.
- If you later add iOS support, typical steps are:

```sh
cd ios && pod install && cd ..
yarn ios
```
