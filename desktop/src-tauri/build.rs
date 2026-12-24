fn main() {
    if std::env::var("CARGO_CFG_TARGET_OS").as_deref() == Ok("macos") {
        println!("cargo:rerun-if-changed=src/mac_voice.m");
        println!("cargo:rerun-if-changed=Info.plist");
        cc::Build::new()
            .file("src/mac_voice.m")
            .flag("-fobjc-arc")
            .flag("-fblocks")
            .compile("mac_voice");
        for framework in ["Speech", "AVFoundation", "Foundation"] {
            println!("cargo:rustc-link-lib=framework={framework}");
        }
    }
    tauri_build::build()
}
