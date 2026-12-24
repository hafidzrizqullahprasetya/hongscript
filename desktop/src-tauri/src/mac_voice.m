#import <AVFoundation/AVFoundation.h>
#include <stdbool.h>

typedef void (*AudioSink)(uint32_t, const float *, uint32_t, double);
typedef void (*Failure)(uint32_t, const char *);

// Serialize engine ownership and permission callbacks on the main thread.
static AVAudioEngine *engine;
static uint32_t current;

static void stop(void) {
    if (engine) {
        [engine stop];
        [engine.inputNode removeTapOnBus:0];
        engine = nil;
    }
    current = 0;
}

void hs_finish(uint32_t identifier) {
    dispatch_async(dispatch_get_main_queue(), ^{
        if (current == identifier) stop();
    });
}

static void record(uint32_t identifier, AudioSink sink, Failure fail) {
    AVAudioEngine *capture = [AVAudioEngine new];
    AVAudioInputNode *input = capture.inputNode;
    AVAudioFormat *format = [input outputFormatForBus:0];
    if (!format.channelCount || format.sampleRate < 8000 || format.commonFormat != AVAudioPCMFormatFloat32) {
        fail(identifier, "Pilih mikrofon aktif di pengaturan Suara Mac.");
        return;
    }
    @try {
        [input installTapOnBus:0 bufferSize:1024 format:format block:^(AVAudioPCMBuffer *buffer, AVAudioTime * __unused when) {
            if (buffer.frameLength && buffer.floatChannelData)
                sink(identifier, buffer.floatChannelData[0], buffer.frameLength, buffer.format.sampleRate);
        }];
        engine = capture;
        if (![engine startAndReturnError:NULL]) fail(identifier, "Mikrofon tidak dapat dinyalakan.");
    } @catch (NSException *exception) {
        fail(identifier, "Mikrofon tidak tersedia. Periksa perangkat input Mac.");
    }
}

void hs_listen(uint32_t identifier, AudioSink sink, Failure fail) {
    dispatch_async(dispatch_get_main_queue(), ^{
        stop();
        current = identifier;
        if (![NSBundle.mainBundle objectForInfoDictionaryKey:@"NSMicrophoneUsageDescription"]) {
            fail(identifier, "Buka HongScript.app untuk memakai mikrofon.");
            return;
        }
        if (@available(macOS 10.14, *)) {
            [AVCaptureDevice requestAccessForMediaType:AVMediaTypeAudio completionHandler:^(BOOL allowed) {
                dispatch_async(dispatch_get_main_queue(), ^{
                    if (current != identifier) return;
                    if (!allowed) fail(identifier, "Izinkan Mikrofon untuk HongScript di Privasi & Keamanan Mac.");
                    else record(identifier, sink, fail);
                });
            }];
        } else record(identifier, sink, fail);
    });
}
