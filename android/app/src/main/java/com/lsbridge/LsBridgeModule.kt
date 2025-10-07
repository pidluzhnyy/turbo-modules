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
import java.util.concurrent.atomic.AtomicInteger

// ----- DTO -----
data class Tick(
  val id: String,
  val symbol: String,
  val bid: Double,
  val ask: Double,
  val ts: Long
)

// ----- Маппинг DTO -> Writable* -----
private object DtoKeys {
  const val ID = "id"
  const val SYMBOL = "symbol"
  const val BID = "bid"
  const val ASK = "ask"
  const val TS = "ts"
}

private fun Tick.toWritableMap(): WritableMap =
  Arguments.createMap().apply {
    putString(DtoKeys.ID, id)
    putString(DtoKeys.SYMBOL, symbol)
    putDouble(DtoKeys.BID, bid)
    putDouble(DtoKeys.ASK, ask)
    putDouble(DtoKeys.TS, ts.toDouble())
  }

private fun List<Tick>.toWritableArray(): WritableArray = 
  Arguments.createArray().apply { for (t in this@toWritableArray) pushMap(t.toWritableMap()) }

private fun List<String>.toWritableArrayOfStrings(): WritableArray = 
  Arguments.createArray().apply { for (s in this@toWritableArrayOfStrings) pushString(s) }

// ----- TurboModule -----
@ReactModule(name = LsBridgeModule.NAME)
class LsBridgeModule(private val ctx: ReactApplicationContext) : NativeLsBridgeSpec(ctx) {
  companion object { const val NAME = "LsBridge" }

  private val nextId = AtomicInteger(1)
  private data class Sub(
    val cb: Callback,
    val handle: Any // <-- заглушка
  )
  private val subs = ConcurrentHashMap<Int, Sub>()

  override fun getTicksSnapshot(symbols: ReadableArray, promise: Promise) {
    val demo = listOf(Tick("1","AAPL",170.1,170.2, System.currentTimeMillis()))
    promise.resolve(demo.toWritableArray())
  }

  override fun subscribeTicks(symbols: ReadableArray, cb: Callback): Double {
    val id = nextId.getAndIncrement()
    subs[id] = Sub(cb, Any()) // заглушка

    // --- DEMO: Simulate some events ---
    val handler = android.os.Handler(android.os.Looper.getMainLooper())
    handler.postDelayed({
        subs[id]?.let { 
            val demoUpsert = listOf(Tick("2","GOOG",2800.5,2800.6, System.currentTimeMillis()))
            val demoRemove = listOf<String>()
            it.cb.invoke(demoUpsert.toWritableArray(), demoRemove.toWritableArrayOfStrings())
        }
    }, 2000)

    return id.toDouble()
  }

  override fun unsubscribe(subscriptionId: Double) {
    subs.remove(subscriptionId.toInt())
  }

  override fun invalidate() {
    subs.clear()
    super.invalidate()
  }
}
