use image::{
    RgbaImage,
    imageops::{self, FilterType},
};

pub fn macos_icon() -> RgbaImage {
    let source = image::load_from_memory(include_bytes!("../assets/hongscript.png"))
        .expect("bundled HongScript artwork");
    let artwork = source.crop_imm(246, 241, 762, 744).to_rgba8();
    let mut tile = imageops::resize(&artwork, 824, 824, FilterType::Lanczos3);
    // Round only the tile's corners. The black interior is part of the logo.
    for (x, y, pixel) in tile.enumerate_pixels_mut() {
        let dx = ((x as f32 - 411.5).abs() - 170.).max(0.) / 242.;
        let dy = ((y as f32 - 411.5).abs() - 170.).max(0.) / 242.;
        let distance = (dx.powf(2.65) + dy.powf(2.65)).powf(1. / 2.65);
        pixel[3] = ((1. - distance) * 242. * 255. + 127.5).clamp(0., 255.) as u8;
    }
    let mut canvas = RgbaImage::new(1024, 1024);
    imageops::replace(&mut canvas, &tile, 100, 100);
    canvas
}

#[test]
fn icon_has_transparent_insets() {
    let image = macos_icon();
    for i in 0..1024 {
        let visible = (100..924).contains(&i);
        assert_eq!(image[(i, 512)][3] > 127, visible);
        assert_eq!(image[(512, i)][3] > 127, visible);
    }
    assert_eq!(image[(100, 100)][3], 0);
}
