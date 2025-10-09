package com.lsbridge

import com.common.SubscriptionManager
import com.app.NativeLsBridgeSpec
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReadableArray
import com.facebook.react.module.annotations.ReactModule
import kotlinx.coroutines.*
import kotlinx.coroutines.flow.Flow
import kotlinx.coroutines.flow.flow
import java.util.concurrent.ConcurrentHashMap
import kotlin.random.Random

data class Tick(val id: String, val symbol: String, val bid: Double, val ask: Double, val ts: Long)

private val ALL_SYMBOLS = listOf("AAPL", "GOOGL", "MSFT", "AMZN", "META", "TSLA", "NVDA", "JPM", "JNJ", "V", "PG", "MA", "UNH", "HD", "DIS", "PYPL", "BAC", "ADBE", "NFLX", "CRM")
private fun Tick.toWritableMap() = Arguments.createMap().apply { putString("id", id); putString("symbol", symbol); putDouble("bid", bid); putDouble("ask", ask); putDouble("ts", ts.toDouble()) }
private fun List<Tick>.toWritableArray() = Arguments.createArray().apply { for (t in this@toWritableArray) pushMap(t.toWritableMap()) }

data class SubscriptionContext(val symbols: List<String>)

@ReactModule(name = LsBridgeModule.NAME)
class LsBridgeModule(private val ctx: ReactApplicationContext)
    : NativeLsBridgeSpec(ctx) {

    companion object {
        const val NAME = "LsBridge"
        const val EVENT_TICK = "LsBridge.tickUpdate"
    }

    private val moduleJob = SupervisorJob()
    private val moduleScope = CoroutineScope(Dispatchers.IO + moduleJob)

    private var currentTicks = ConcurrentHashMap<String, Tick>()

    override fun addListener(eventName: String) {
        // Пустая реализация.
    }

    // ИСПРАВЛЕНО: Тип параметра изменен на Double в соответствии с сгенерированным интерфейсом
    override fun removeListeners(count: Double) {
        // Пустая реализация.
    }

    private val flowProvider: (params: SubscriptionContext) -> Flow<Tick> = { params ->
        flow {
            while (true) {
                delay(500L)
                val randomSymbol = params.symbols.randomOrNull() ?: continue
                val currentTick = currentTicks[randomSymbol] ?: continue

                val changePercent = (Random.nextDouble() - 0.5) * 0.4
                var newBid = currentTick.bid * (1 + changePercent)
                if (newBid < 100.0) { newBid = currentTick.bid * (1 + Random.nextDouble(0.2)) }
                
                val updatedTick = currentTick.copy(
                    bid = newBid,
                    ask = newBid + Random.nextDouble(1.0),
                    ts = System.currentTimeMillis()
                )
                
                currentTicks[randomSymbol] = updatedTick
                
                emit(updatedTick)
            }
        }
    }

    private val subscriptionManager = SubscriptionManager(
        scope = moduleScope,
        ctx = ctx,
        eventName = EVENT_TICK,
        flowProvider = flowProvider
    )

    init {
        ALL_SYMBOLS.forEachIndexed { index, symbol ->
            val price = 150.0 + Random.nextDouble(100.0)
            currentTicks[symbol] = Tick((index + 1).toString(), symbol, price, price + Random.nextDouble(1.0), System.currentTimeMillis())
        }
    }

    override fun subscribe(symbols: ReadableArray, promise: Promise) {
        val symbolsList = symbols.toArrayList().mapNotNull { it.toString() }
        val context = SubscriptionContext(if (symbolsList.contains("all")) ALL_SYMBOLS else symbolsList)
        
        val subscriptionId = subscriptionManager.subscribe(context, 
            payloadPopulator = { payload, tick ->
                payload.putArray("upserts", listOf(tick).toWritableArray())
            }
        )

        promise.resolve(subscriptionId)
    }

    override fun unsubscribe(subscriptionId: String) {
        subscriptionManager.unsubscribe(subscriptionId)
    }

    override fun invalidate() {
        moduleJob.cancel()
        subscriptionManager.invalidate()
        super.invalidate()
    }

    override fun getTicksSnapshot(symbols: ReadableArray, promise: Promise) {
        promise.resolve(currentTicks.values.toList().toWritableArray())
    }
}
