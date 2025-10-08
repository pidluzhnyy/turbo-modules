package com.common

import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.WritableMap
import com.facebook.react.modules.core.DeviceEventManagerModule
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Job
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.catch
import kotlinx.coroutines.flow.launchIn
import kotlinx.coroutines.flow.onEach
import java.util.concurrent.ConcurrentHashMap

/**
 * Современный, асинхронный менеджер подписок на основе Kotlin Coroutines и Flow.
 *
 * @param P Тип параметров, необходимых для создания подписки.
 * @param T Тип данных, которые отдает Flow.
 * @param scope CoroutineScope, в котором будут жить все подписки.
 * @param ctx ReactApplicationContext для отправки событий.
 * @param flowProvider Лямбда, которая создает и возвращает Flow<T> на основе параметров P.
 */
class SubscriptionManager<P, T>(
    private val scope: CoroutineScope,
    private val ctx: ReactApplicationContext,
    private val flowProvider: (params: P) -> Flow<T>
) {
    private val activeJobs = ConcurrentHashMap<String, Job>()

    /**
     * Создает и запускает новую подписку.
     * @param subscriptionId Уникальный ID подписки.
     * @param params Параметры для `flowProvider`.
     * @param eventProcessor Лямбда, которая преобразует данные T в WritableMap и отправляет событие.
     */
    fun subscribe(
        subscriptionId: String,
        params: P,
        eventProcessor: (data: T) -> Unit
    ) {
        if (activeJobs.containsKey(subscriptionId)) return

        val job = flowProvider(params)
            .onEach { data -> eventProcessor(data) }
            .catch { e ->
                // TODO: Log error, e.g., to a crashlytics service
                println("Error in flow for subscription $subscriptionId: ${e.message}")
            }
            .launchIn(scope) // Запускаем сбор Flow в предоставленном scope

        activeJobs[subscriptionId] = job
    }

    /**
     * Останавливает и удаляет подписку.
     */
    fun unsubscribe(subscriptionId: String) {
        activeJobs.remove(subscriptionId)?.cancel() // Отменяем Job, что останавливает Flow
    }

    /**
     * Отменяет все активные подписки. Обычно вызывается из `invalidate()` модуля.
     */
    fun invalidate() {
        activeJobs.values.forEach { it.cancel() }
        activeJobs.clear()
    }

    fun sendEvent(eventName: String, params: WritableMap?) {
        if (ctx.hasActiveReactInstance()) {
            ctx.getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter::class.java)
                .emit(eventName, params)
        }
    }
}
