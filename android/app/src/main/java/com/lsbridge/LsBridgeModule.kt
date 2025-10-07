package com.lsbridge

import com.app.NativeLsBridgeSpec
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Callback
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.bridge.WritableArray
import com.facebook.react.bridge.WritableMap
import com.facebook.react.module.annotations.ReactModule
import java.util.concurrent.ConcurrentHashMap
import java.util.concurrent.Executors
import java.util.concurrent.ScheduledFuture
import java.util.concurrent.TimeUnit
import java.util.concurrent.atomic.AtomicInteger // <--- ИСПРАВЛЕНИЕ 1: Добавляем импорт
import kotlin.random.Random

// ----- DTO и Константы -----
data class Tick(
    val id: String,
    val symbol: String,
    var bid: Double,
    var ask: Double,
    var ts: Long
)

private val SYMBOLS = listOf(
    "AAPL", "GOOGL", "MSFT", "AMZN", "META", "TSLA", "NVDA", "JPM", "JNJ", "V",
    "PG", "MA", "UNH", "HD", "DIS", "PYPL", "BAC", "ADBE", "NFLX", "CRM"
)

// ----- Мапперы -----
private fun Tick.toWritableMap(): WritableMap = Arguments.createMap().apply {
    putString("id", id)
    putString("symbol", symbol)
    putDouble("bid", bid)
    putDouble("ask", ask)
    putDouble("ts", ts.toDouble())
}

private fun List<Tick>.toWritableArray(): WritableArray = Arguments.createArray().apply {
    for (t in this@toWritableArray) pushMap(t.toWritableMap())
}

// ----- TurboModule -----
@ReactModule(name = LsBridgeModule.NAME)
class LsBridgeModule(private val ctx: ReactApplicationContext) : NativeLsBridgeSpec(ctx) {
    companion object { const val NAME = "LsBridge" }

    private val scheduler = Executors.newSingleThreadScheduledExecutor()
    private val subscriptions = ConcurrentHashMap<Int, ScheduledFuture<*>>()
    private var currentTicks = ConcurrentHashMap<String, Tick>()
    private val nextSubId = AtomicInteger(1) // <--- ИСПРАВЛЕНИЕ 2: Добавляем атомарный счетчик

    init {
        // Инициализируем начальные значения
        SYMBOLS.forEachIndexed { index, symbol ->
            val initialPrice = 150.0 + Random.nextDouble(100.0)
            currentTicks[symbol] = Tick(
                id = (index + 1).toString(),
                symbol = symbol,
                bid = initialPrice,
                ask = initialPrice + Random.nextDouble(1.0),
                ts = System.currentTimeMillis()
            )
        }
    }

    override fun getTicksSnapshot(symbols: ReadableArray, promise: Promise) {
        promise.resolve(currentTicks.values.toList().toWritableArray())
    }

    override fun subscribeTicks(symbols: ReadableArray, cb: Callback): Double {
        val subId = nextSubId.getAndIncrement()

        val task = scheduler.scheduleAtFixedRate({ 
            val randomSymbol = SYMBOLS.random()
            val tickToUpdate = currentTicks[randomSymbol] ?: return@scheduleAtFixedRate

            var changePercent = (Random.nextDouble() - 0.5) * 0.4 // +/- 20%
            var newBid = tickToUpdate.bid * (1 + changePercent)

            if (newBid < 100.0) {
                newBid = tickToUpdate.bid * (1 + Random.nextDouble(0.2))
            }

            tickToUpdate.bid = newBid
            tickToUpdate.ask = newBid + Random.nextDouble(1.0)
            tickToUpdate.ts = System.currentTimeMillis()

            if (ctx.hasActiveReactInstance()) {
                ctx.runOnJSQueueThread {
                    cb.invoke(listOf(tickToUpdate).toWritableArray(), Arguments.createArray())
                }
            }

        }, 0, 500, TimeUnit.MILLISECONDS)

        subscriptions[subId] = task
        return subId.toDouble()
    }

    override fun unsubscribe(subscriptionId: Double) {
        val subIdInt = subscriptionId.toInt()
        subscriptions.remove(subIdInt)?.cancel(true)
    }

    override fun invalidate() {
        subscriptions.values.forEach { it.cancel(true) }
        subscriptions.clear()
        super.invalidate()
    }
}
