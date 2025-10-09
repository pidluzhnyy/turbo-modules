package com.common

import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.launchIn
import kotlinx.coroutines.flow.onEach
import java.util.UUID
import java.util.concurrent.ConcurrentHashMap

class SubscriptionManager<P, T>(
    private val scope: CoroutineScope,
    private val ctx: ReactApplicationContext,
    private val eventName: String,
    private val flowProvider: (params: P) -> Flow<T>
) {
    private val activeJobs = ConcurrentHashMap<String, Job>()

    fun subscribe(
        params: P,
        payloadPopulator: (payload: WritableMap, data: T) -> Unit
    ): String {
        val subscriptionId = UUID.randomUUID().toString()

        if (activeJobs.containsKey(subscriptionId)) {
            return subscribe(params, payloadPopulator)
        }

        val job = flowProvider(params)
            .onEach { data ->
                val eventData = Arguments.createMap().apply {
                    putString("subscriptionId", subscriptionId)
                    payloadPopulator(this, data)
                }
                sendEvent(eventName, eventData)
            }
            .catch { e ->
                println("Error in flow for subscription $subscriptionId: ${e.message}")
            }
            .launchIn(scope)

        activeJobs[subscriptionId] = job

        return subscriptionId
    }

    fun unsubscribe(subscriptionId: String) {
        activeJobs.remove(subscriptionId)?.cancel()
    }

    fun invalidate() {
        activeJobs.values.forEach { it.cancel() }
        activeJobs.clear()
    }

    // ИСПРАВЛЕНО: Отправка событий теперь происходит в JS-потоке
    private fun sendEvent(eventName: String, params: WritableMap?) {
        if (ctx.hasActiveReactInstance()) {
            ctx.runOnJSQueueThread {
                ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                    .emit(eventName, params)
            }
        }
    }
}
