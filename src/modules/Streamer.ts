import NativeStreamer from './specs/NativeStreamer';

export const Streamer = {
  /**
   * Get a single string value from native.
   */
  getValue(): string {
    return NativeStreamer?.getValue();
  },

  //   /**
  //    * Start streaming and subscribe to events.
  //    * Returns unsubscribe function.
  //    */
  //   startStream(callback: StreamCallback): () => void {
  //     const subscription = StreamerEventEmitter.addListener(
  //       'onData',
  //       (data: string) => {
  //         callback(data);
  //       },
  //     );

  //     NativeStreamer.startStream();

  //     return () => {
  //       subscription.remove();
  //       NativeStreamer.stopStream();
  //     };
  //   },
};
