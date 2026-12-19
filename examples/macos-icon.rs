#[path = "../src/icon.rs"]
mod icon;

fn main() -> image::ImageResult<()> {
    let path = std::env::args_os().nth(1).expect("output PNG path");
    icon::macos_icon().save(path)
}
