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

// 1. Tick теперь неизменяемый (immutable)
data class Tick(val id: String, val symbol: String, val bid: Double, val ask: Double, val ts: Long)

private val ALL_SYMBOLS = listOf(
    "AAPL",
    "GOOGL",
    "MSFT",
    "AMZN",
    "META",
    "TSLA",
    "NVDA",
    "JPM",
    "JNJ",
    "V",
    "PG",
    "MA",
    "UNH",
    "HD",
    "DIS",
    "PYPL",
    "BAC",
    "ADBE",
    "NFLX",
    "CRM"
)

private fun Tick.toWritableMap() = Arguments.createMap().apply {
    putString("id", id)
    putString("symbol", symbol)
    putDouble("bid",bid)
    putDouble("ask", ask)
    putDouble("ts", ts.toDouble())
}

private fun List<Tick>.toWritableArray() =
    Arguments.createArray().apply { for (t in this@toWritableArray) pushMap(t.toWritableMap()) }

data class SubscriptionContext(val symbols: List<String>)

@ReactModule(name = LsBridgeModule.NAME)
class LsBridgeModule(private val ctx: ReactApplicationContext) : NativeLsBridgeSpec(ctx) {

    companion object {
        const val NAME = "LsBridge"
        const val TICK_EVENT_NAME_PREFIX = "LsBridge_tickUpdate_"
    }

    // 2. Создаем CoroutineScope, привязанный к жиненному циклу модуля
    private val moduleJob = SupervisorJob()
    private val moduleScope = CoroutineScope(Dispatchers.IO + moduleJob)

    private var currentTicks = ConcurrentHashMap<String, Tick>()

    // 3. Определяем провайдер Flow, который будет генерировать тики
    private val flowProvider: (params: SubscriptionContext) -> Flow<Tick> = { params ->
        flow {
            while (true) {
                delay(500L) // Генерируем тик каждые 500 мс
                val randomSymbol = params.symbols.randomOrNull() ?: continue
                val currentTick = currentTicks[randomSymbol] ?: continue

                // Создаем новый тик через copy(), а не мутируем старый
                val changePercent = (Random.nextDouble() - 0.5) * 0.4
                var newBid = currentTick.bid * (1 + changePercent)
                if (newBid < 100.0) {
                    newBid = currentTick.bid * (1 + Random.nextDouble(0.2))
                }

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

    // 4. Инициализируем новый SubscriptionManager
    private val subscriptionManager = SubscriptionManager(
        scope = moduleScope,
        ctx = ctx,
        flowProvider = flowProvider
    )

    init {
        ALL_SYMBOLS.forEachIndexed { index, symbol ->
            val price = 150.0 + Random.nextDouble(100.0)
            currentTicks[symbol] = Tick(
                (index + 1).toString(),
                symbol,
                price,
                price + Random.nextDouble(1.0),
                System.currentTimeMillis()
            )
        }
    }

    // 5. Переписываем subscribe для работы с новым менеджером
    override fun subscribe(subscriptionId: String, symbols: ReadableArray) {
        val symbolsList = symbols.toArrayList().mapNotNull { it.toString() }
        val context =
            SubscriptionContext(if (symbolsList.contains("all")) ALL_SYMBOLS else symbolsList)

        val eventName = TICK_EVENT_NAME_PREFIX + subscriptionId

        // Подписываемся, передавая лямбду для обработки каждого нового тика
        subscriptionManager.subscribe(subscriptionId, context) { tick ->
            val eventData = Arguments.createMap().apply {
                putArray("upserts", listOf(tick).toWritableArray())
            }
            subscriptionManager.sendEvent(eventName, eventData)
        }
    }

    // 6. Обновляем unsubscribe
    override fun unsubscribe(subscriptionId: String) {
        subscriptionManager.unsubscribe(subscriptionId)
    }

    // 7. Обновляем invalidate для отмены всех корутин
    override fun invalidate() {
        moduleJob.cancel() // Отменяем все корутины, запущенные в moduleScope
        subscriptionManager.invalidate() // Очищаем оставшиеся подписки
        super.invalidate()
    }

    override fun getTicksSnapshot(symbols: ReadableArray, promise: Promise) {
        promise.resolve(currentTicks.values.toList().toWritableArray())
    }
}
