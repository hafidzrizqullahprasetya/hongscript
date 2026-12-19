use super::Pdf;

#[derive(Clone, Copy, PartialEq)]
pub enum Paper {
    A4,
    Letter,
}

#[derive(Clone, Copy)]
pub struct Layout {
    pub paper: Paper,
    pub landscape: bool,
    pub margin_mm: u8,
}

impl Default for Layout {
    fn default() -> Self {
        Self {
            paper: Paper::A4,
            landscape: false,
            margin_mm: 12,
        }
    }
}

impl Layout {
    pub fn size(self) -> (f32, f32) {
        let (w, h) = match self.paper {
            Paper::A4 => (595.28, 841.89),
            Paper::Letter => (612., 792.),
        };
        if self.landscape { (h, w) } else { (w, h) }
    }
    pub fn margin(self) -> f32 {
        self.margin_mm.min(35) as f32 * 72. / 25.4
    }
}

impl Pdf {
    pub fn layout(&self) -> Layout {
        Layout {
            paper: if self.pw == super::W {
                Paper::Letter
            } else {
                Paper::A4
            },
            landscape: self.pw > self.ph,
            margin_mm: 0,
        }
    }

    // Preserve the coordinates of complex scheduling grids when fitting a different paper size.
    pub fn fit_to(&self, layout: Layout) -> Self {
        let (pw, ph) = layout.size();
        let gap = layout.margin() * 2.;
        let scale = ((pw - gap) / self.pw).min((ph - gap) / self.ph);
        let x = (pw - self.pw * scale) / 2.;
        let y = (ph - self.ph * scale) / 2.;
        let pages = self
            .pages
            .iter()
            .chain([&self.cur])
            .filter(|p| !p.is_empty())
            .map(|p| format!("q {scale:.6} 0 0 {scale:.6} {x:.3} {y:.3} cm\n{p}\nQ\n"))
            .collect();
        Self {
            pw,
            ph,
            pages,
            cur: String::new(),
        }
    }
}

#[test]
fn fixed_layout_fits_all_pages() {
    let mut p = Pdf::new();
    p.new_page();
    p.new_page();
    let out = p.fit_to(Layout::default());
    assert_eq!(out.pages.len(), 2);
    assert_eq!((out.pw, out.ph), Layout::default().size());
    assert!(
        out.pages
            .iter()
            .all(|p| p.starts_with("q 0.") && p.ends_with("Q\n"))
    );
}
