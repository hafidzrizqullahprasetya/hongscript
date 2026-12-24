#import <AVFoundation/AVFoundation.h>
#import <Speech/Speech.h>
#include <stdbool.h>

typedef void (*Sink)(uint32_t, const char *, bool, bool);

// All lifecycle transitions run on the main queue. The audio tap only feeds its own request.
@interface HSListener : NSObject
@property uint32_t identifier;
@property Sink sink;
@property(nonatomic, strong) AVAudioEngine *engine;
@property(nonatomic, strong) SFSpeechRecognizer *recognizer;
@property(nonatomic, strong) SFSpeechAudioBufferRecognitionRequest *request;
@property(nonatomic, strong) SFSpeechRecognitionTask *task;
@property BOOL tapping;
- (void)start;
- (void)finish:(NSString *)text error:(BOOL)error;
- (void)stopAudio;
@end

static HSListener *active;

@implementation HSListener
- (void)stopAudio {
    if (!self.tapping) return;
    self.tapping = NO;
    [self.engine stop];
    [self.engine.inputNode removeTapOnBus:0];
    [self.request endAudio];
}
- (void)finish:(NSString *)text error:(BOOL)error {
    if (active != self) return;
    [self stopAudio];
    [self.task cancel];
    self.task = nil;
    self.sink(self.identifier, text.UTF8String ?: "", true, error);
    active = nil;
}
- (void)start {
    if (active != self) return;
    if (@available(macOS 10.15, *)) {
        self.recognizer = [[SFSpeechRecognizer alloc] initWithLocale:[NSLocale localeWithLocaleIdentifier:@"id-ID"]];
        if (!self.recognizer.available) {
            [self finish:@"Pengenalan bahasa Indonesia belum tersedia. Periksa koneksi dan pengaturan Dikte." error:YES];
            return;
        }
        self.engine = [AVAudioEngine new];
        AVAudioInputNode *input = self.engine.inputNode;
        AVAudioFormat *format = [input outputFormatForBus:0];
        if (!format.channelCount || !format.sampleRate) {
            [self finish:@"Pilih mikrofon aktif di pengaturan Suara Mac." error:YES];
            return;
        }
        SFSpeechAudioBufferRecognitionRequest *request = [SFSpeechAudioBufferRecognitionRequest new];
        self.request = request;
        request.shouldReportPartialResults = YES;
        __weak HSListener *weakSelf = self;
        self.task = [self.recognizer recognitionTaskWithRequest:request resultHandler:^(SFSpeechRecognitionResult *result, NSError *error) {
            dispatch_async(dispatch_get_main_queue(), ^{
                HSListener *listener = weakSelf;
                if (!listener || listener != active) return;
                NSString *text = result.bestTranscription.formattedString;
                if (result.isFinal) [listener finish:text ?: @"" error:NO];
                else if (error) [listener finish:@"Ucapan belum dikenali. Periksa mikrofon dan koneksi lalu coba lagi." error:YES];
                else if (text.length) listener.sink(listener.identifier, text.UTF8String, false, false);
            });
        }];
        @try {
            [input installTapOnBus:0 bufferSize:1024 format:format block:^(AVAudioPCMBuffer *buffer, AVAudioTime * __unused when) {
                [request appendAudioPCMBuffer:buffer];
            }];
            self.tapping = YES;
            if (![self.engine startAndReturnError:NULL])
                [self finish:@"Mikrofon tidak dapat dinyalakan." error:YES];
        } @catch (NSException *exception) {
            [self finish:@"Mikrofon tidak tersedia. Periksa perangkat input Mac." error:YES];
        }
    } else [self finish:@"Pengenalan suara membutuhkan macOS 10.15 atau lebih baru." error:YES];
}
@end

void hs_finish(uint32_t identifier, bool cancel) {
    dispatch_async(dispatch_get_main_queue(), ^{
        if (active.identifier != identifier) return;
        if (cancel || !active.tapping) [active finish:@"" error:NO];
        else [active stopAudio];
    });
}

void hs_listen(uint32_t identifier, Sink sink) {
    dispatch_async(dispatch_get_main_queue(), ^{
        HSListener *listener = [HSListener new];
        active = listener;
        listener.sink = sink;
        listener.identifier = identifier;
        // Enforce a capture limit even if the WebView is reloaded or its timers suspended.
        dispatch_after(dispatch_time(DISPATCH_TIME_NOW, 25 * NSEC_PER_SEC), dispatch_get_main_queue(), ^{
            if (active == listener) [listener finish:@"Waktu pengenalan habis. Coba lagi." error:YES];
        });
        if (@available(macOS 10.15, *)) {
            NSBundle *bundle = NSBundle.mainBundle;
            if (![bundle objectForInfoDictionaryKey:@"NSMicrophoneUsageDescription"] ||
                ![bundle objectForInfoDictionaryKey:@"NSSpeechRecognitionUsageDescription"]) {
                [listener finish:@"Buka HongScript.app untuk memakai mikrofon." error:YES];
                return;
            }
            [SFSpeechRecognizer requestAuthorization:^(SFSpeechRecognizerAuthorizationStatus status) {
                dispatch_async(dispatch_get_main_queue(), ^{
                    if (active != listener) return;
                    if (status != SFSpeechRecognizerAuthorizationStatusAuthorized) {
                        [listener finish:@"Izinkan Pengenalan Ucapan untuk HongScript di Privasi & Keamanan Mac." error:YES];
                        return;
                    }
                    [AVCaptureDevice requestAccessForMediaType:AVMediaTypeAudio completionHandler:^(BOOL allowed) {
                        dispatch_async(dispatch_get_main_queue(), ^{
                            if (active != listener) return;
                            if (allowed) [listener start];
                            else [listener finish:@"Izinkan Mikrofon untuk HongScript di Privasi & Keamanan Mac." error:YES];
                        });
                    }];
                });
            }];
        } else [listener finish:@"Pengenalan suara membutuhkan macOS 10.15 atau lebih baru." error:YES];
    });
}
