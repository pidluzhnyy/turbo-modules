package com.common

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledFuture
import java.util.concurrent.TimeUnit

/**
 * КОНКРЕТНЫЙ, типизированный менеджер подписок для Turbo-модулей.
 * Инкапсулирует всю логику управления жизненным циклом подписок и шедулера.
 *
 * @param T Тип контекста, который будет храниться для каждой подписки.
 * @param ctx ReactApplicationContext.
 * @param periodMs Период в миллисекундах для запуска основной задачи.
 * @param processor Лямбда-функция, содержащая всю бизнес-логику по обработке подписок.
 */
class SubscriptionManager<T>(
    private val ctx: ReactApplicationContext,
    private val periodMs: Long,
    private val processor: (activeSubscriptions: Map<String, T>) -> Unit
) {
    private val scheduler = Executors.newSingleThreadScheduledExecutor()
    private var masterTask: ScheduledFuture<*>? = null
    private val subscriptions = ConcurrentHashMap<String, T>()

    fun addSubscription(subscriptionId: String, context: T) {
        subscriptions[subscriptionId] = context
        if (subscriptions.size == 1) {
            startMasterScheduler()
        }
    }

    fun removeSubscription(subscriptionId: String) {
        subscriptions.remove(subscriptionId)
        if (subscriptions.isEmpty()) {
            stopMasterScheduler()
        }
    }

    fun invalidate() {
        stopMasterScheduler()
        subscriptions.clear()
    }

    fun sendEvent(eventName: String, params: WritableMap?) {
        if (ctx.hasActiveReactInstance()) {
            ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit(eventName, params)
        }
    }

    private fun startMasterScheduler() {
        if (masterTask != null) return

        masterTask = scheduler.scheduleAtFixedRate({
            try {
                // Вызываем переданную лямбду с текущими подписками
                processor(subscriptions.toMap())
            } catch (e: Exception) {
                // TODO: Log error
            }
        }, 0, periodMs, TimeUnit.MILLISECONDS)
    }

    private fun stopMasterScheduler() {
        masterTask?.cancel(true)
        masterTask = null
    }
}
