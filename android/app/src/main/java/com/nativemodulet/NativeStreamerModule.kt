package com.nativemodulet

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.nativemodulet.NativeStreamerSpec
import kotlin.concurrent.thread
import kotlin.random.Random

class NativeStreamerModule(reactContext: ReactApplicationContext) :
  NativeStreamerSpec(reactContext) {

  private val reactAppContext = reactContext
  @Volatile private var streaming = false

  override fun getName() = NAME

  // Existing sync method
  override fun getValue(): String {
    return "hello from native"
  }

  // Start streaming random numbers
  override fun startStreaming() {
    if (streaming) return
    streaming = true

    thread(start = true) {
      while (streaming) {
        val randomNumber = Random.nextInt(0, 100)
        sendEvent("onRandomNumber", randomNumber)
        Thread.sleep(1000) // every 1 second
      }
    }
  }

  // Stop streaming
  override fun stopStreaming() {
    streaming = false
  }

  // Emit to JS
  private fun sendEvent(eventName: String, data: Any) {
    reactAppContext
      .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
      .emit(eventName, data)
  }

  companion object {
    const val NAME = "NativeStreamer"
  }
}
