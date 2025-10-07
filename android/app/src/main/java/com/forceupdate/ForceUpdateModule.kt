package com.forceupdate

import android.os.Handler
import android.os.Looper
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.modules.core.DeviceEventManagerModule
import com.facebook.react.turbomodule.core.interfaces.TurboModule

class ForceUpdateModule(private val reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext), TurboModule {

    companion object {
        const val NAME = "ForceUpdate"
        private const val DELAY_MS: Long = 5000 // change delay here
    }

    override fun getName() = NAME

    init {
        // Schedule the event emission as soon as module is created
        Handler(Looper.getMainLooper()).postDelayed({
            sendForceUpdateRequired()
        }, DELAY_MS)
    }

    private fun sendForceUpdateRequired() {
       /* reactContext
            .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
            .emit("forceUpdateRequired", null)*/
    }

    // Required for NativeEventEmitter compatibility
    fun addListener(eventName: String?) { /* no-op */ }
    fun removeListeners(count: Double) { /* no-op */ }
}
