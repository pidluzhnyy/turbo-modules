package com.lsbridge

import com.common.SubscriptionManager
import com.app.NativeLsBridgeSpec
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.module.annotations.ReactModule
import java.util.concurrent.ConcurrentHashMap
import kotlin.random.Random

// DTO, Константы и Мапперы (без изменений)
data class Tick(val id: String, val symbol: String, var bid: Double, var ask: Double, var ts: Long)
private val ALL_SYMBOLS = listOf("AAPL", "GOOGL", "MSFT", "AMZN", "META", "TSLA", "NVDA", "JPM", "JNJ", "V", "PG", "MA", "UNH", "HD", "DIS", "PYPL", "BAC", "ADBE", "NFLX", "CRM")
private fun Tick.toWritableMap() = Arguments.createMap().apply { putString("id", id); putString("symbol", symbol); putDouble("bid", bid); putDouble("ask", ask); putDouble("ts", ts.toDouble()) }
private fun List<Tick>.toWritableArray() = Arguments.createArray().apply { for (t in this@toWritableArray) pushMap(t.toWritableMap()) }

data class SubscriptionContext(val symbols: List<String>)

@ReactModule(name = LsBridgeModule.NAME)
class LsBridgeModule(ctx: ReactApplicationContext)
    : NativeLsBridgeSpec(ctx) {

    companion object {
        const val NAME = "LsBridge"
        const val TICK_EVENT_NAME_PREFIX = "LsBridge_tickUpdate_"
    }

    private var currentTicks = ConcurrentHashMap<String, Tick>()

    // ИСПРАВЛЕНИЕ: Явно указываем тип, чтобы разорвать рекурсию
    private val subscriptionManager: SubscriptionManager<SubscriptionContext> = SubscriptionManager(ctx, 500L) {
        activeSubscriptions ->
            activeSubscriptions.forEach { (subId, context) ->
                val randomSymbol = context.symbols.randomOrNull() ?: return@forEach
                val tickToUpdate = currentTicks[randomSymbol] ?: return@forEach

                // Логика обновления цены
                var changePercent = (Random.nextDouble() - 0.5) * 0.4
                var newBid = tickToUpdate.bid * (1 + changePercent)
                if (newBid < 100.0) { newBid = tickToUpdate.bid * (1 + Random.nextDouble(0.2)) }
                tickToUpdate.bid = newBid
                tickToUpdate.ask = newBid + Random.nextDouble(1.0)
                tickToUpdate.ts = System.currentTimeMillis()

                // Отправляем событие через метод менеджера
                val eventName = TICK_EVENT_NAME_PREFIX + subId
                val eventData = Arguments.createMap().apply {
                    putArray("upserts", listOf(tickToUpdate).toWritableArray())
                }
                subscriptionManager.sendEvent(eventName, eventData)
            }
    }

    init {
        ALL_SYMBOLS.forEachIndexed { index, symbol ->
            val price = 150.0 + Random.nextDouble(100.0)
            currentTicks[symbol] = Tick((index + 1).toString(), symbol, price, price + Random.nextDouble(1.0), System.currentTimeMillis())
        }
    }

    override fun subscribe(subscriptionId: String, symbols: ReadableArray) {
        val symbolsList = symbols.toArrayList().mapNotNull { it.toString() }
        val context = SubscriptionContext(if (symbolsList.contains("all")) ALL_SYMBOLS else symbolsList)
        subscriptionManager.addSubscription(subscriptionId, context)
    }

    override fun unsubscribe(subscriptionId: String) {
        subscriptionManager.removeSubscription(subscriptionId)
    }

    override fun invalidate() {
        subscriptionManager.invalidate()
        super.invalidate()
    }

    override fun getTicksSnapshot(symbols: ReadableArray, promise: Promise) {
        promise.resolve(currentTicks.values.toList().toWritableArray())
    }
}
