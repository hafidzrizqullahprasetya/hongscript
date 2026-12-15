//! Small lossless XML tree used for Final Draft (.fdx) files.
//!
//! Every element keeps its attributes in their original order and every child
//! node (elements, text, comments, CDATA, processing instructions) is kept, so a
//! file that is read and written again keeps everything HongScript does not
//! understand.

use quick_xml::events::{BytesCData, BytesDecl, BytesText, Event};
use quick_xml::{Reader, Writer};

#[derive(Clone, Debug, PartialEq)]
pub enum Node {
    Element(Element),
    Text(String),
    Comment(String),
    CData(String),
    Pi(String),
}

#[derive(Clone, Debug, Default, PartialEq)]
pub struct Element {
    pub name: String,
    pub attrs: Vec<(String, String)>,
    pub children: Vec<Node>,
    /// Written as `<x></x>` rather than `<x/>` in the file it came from.
    pub open_close: bool,
}

impl Element {
    pub fn new(name: &str) -> Self {
        Element { name: name.to_string(), attrs: Vec::new(), children: Vec::new(), open_close: false }
    }

    pub fn with_attrs(name: &str, attrs: &[(&str, &str)]) -> Self {
        let mut e = Element::new(name);
        for (k, v) in attrs {
            e.attrs.push((k.to_string(), v.to_string()));
        }
        e
    }

    pub fn attr(&self, key: &str) -> Option<&str> {
        self.attrs.iter().find(|(k, _)| k == key).map(|(_, v)| v.as_str())
    }

    pub fn set_attr(&mut self, key: &str, value: &str) {
        if let Some(slot) = self.attrs.iter_mut().find(|(k, _)| k == key) {
            slot.1 = value.to_string();
        } else {
            self.attrs.push((key.to_string(), value.to_string()));
        }
    }

    pub fn remove_attr(&mut self, key: &str) {
        self.attrs.retain(|(k, _)| k != key);
    }

    pub fn child(&self, name: &str) -> Option<&Element> {
        self.children.iter().find_map(|n| match n {
            Node::Element(e) if e.name == name => Some(e),
            _ => None,
        })
    }

    pub fn child_mut(&mut self, name: &str) -> Option<&mut Element> {
        self.children.iter_mut().find_map(|n| match n {
            Node::Element(e) if e.name == name => Some(e),
            _ => None,
        })
    }

    /// Returns the child, creating it at the end when it is missing.
    pub fn ensure_child(&mut self, name: &str) -> &mut Element {
        if self.child(name).is_none() {
            self.children.push(Node::Element(Element::new(name)));
        }
        self.child_mut(name).unwrap()
    }

    pub fn elements(&self) -> impl Iterator<Item = &Element> {
        self.children.iter().filter_map(|n| match n {
            Node::Element(e) => Some(e),
            _ => None,
        })
    }

    pub fn elements_named<'a>(&'a self, name: &'a str) -> impl Iterator<Item = &'a Element> + 'a {
        self.elements().filter(move |e| e.name == name)
    }

    /// Concatenated character data of this element (direct text children only).
    pub fn text(&self) -> String {
        let mut s = String::new();
        for n in &self.children {
            match n {
                Node::Text(t) | Node::CData(t) => s.push_str(t),
                _ => {}
            }
        }
        s
    }

    pub fn set_text(&mut self, text: &str) {
        self.children.retain(|n| !matches!(n, Node::Text(_) | Node::CData(_)));
        if !text.is_empty() {
            self.children.insert(0, Node::Text(text.to_string()));
        }
    }

    /// True when the element has element children (so whitespace between them
    /// is only formatting).
    fn has_element_children(&self) -> bool {
        self.children.iter().any(|n| matches!(n, Node::Element(_)))
    }
}

#[derive(Clone, Debug)]
pub struct XmlDocument {
    pub declaration: String,
    pub root: Element,
}

pub fn parse(data: &str) -> Result<XmlDocument, String> {
    let mut reader = Reader::from_str(data);
    let config = reader.config_mut();
    config.trim_text(false);
    config.expand_empty_elements = false;
    let mut stack: Vec<Element> = Vec::new();
    let mut root: Option<Element> = None;
    let mut declaration = String::from("<?xml version=\"1.0\" encoding=\"UTF-8\" standalone=\"no\" ?>");
    loop {
        let ev = reader.read_event().map_err(|e| format!("XML error at {}: {e}", reader.buffer_position()))?;
        match ev {
            Event::Decl(d) => {
                let raw = String::from_utf8_lossy(&d).to_string();
                declaration = format!("<?{} ?>", raw.trim());
            }
            Event::Start(s) => {
                stack.push(element_from_start(&s)?);
            }
            Event::Empty(s) => {
                let el = element_from_start(&s)?;
                push_node(&mut stack, &mut root, Node::Element(el));
            }
            Event::End(_) => {
                let mut el = stack.pop().ok_or("unbalanced XML")?;
                el.open_close = el.children.is_empty();
                if stack.is_empty() {
                    root = Some(el);
                } else {
                    push_node(&mut stack, &mut root, Node::Element(el));
                }
            }
            Event::Text(t) => {
                let s = t.decode().map_err(|e| e.to_string())?;
                let s = quick_xml::escape::unescape(&s).map_err(|e| e.to_string())?.to_string();
                if let Some(top) = stack.last_mut() {
                    top.children.push(Node::Text(s));
                }
            }
            Event::GeneralRef(r) => {
                let name = r.decode().map_err(|e| e.to_string())?.to_string();
                let resolved = resolve_entity(&name);
                if let Some(top) = stack.last_mut() {
                    if let Some(Node::Text(prev)) = top.children.last_mut() {
                        prev.push_str(&resolved);
                    } else {
                        top.children.push(Node::Text(resolved));
                    }
                }
            }
            Event::CData(c) => {
                let s = String::from_utf8_lossy(&c).to_string();
                if let Some(top) = stack.last_mut() {
                    top.children.push(Node::CData(s));
                }
            }
            Event::Comment(c) => {
                let s = String::from_utf8_lossy(&c).to_string();
                if let Some(top) = stack.last_mut() {
                    top.children.push(Node::Comment(s));
                }
            }
            Event::PI(p) => {
                let s = String::from_utf8_lossy(&p).to_string();
                if let Some(top) = stack.last_mut() {
                    top.children.push(Node::Pi(s));
                }
            }
            Event::DocType(_) => {}
            Event::Eof => break,
        }
    }
    // Merge adjacent text nodes produced by entity references.
    let mut root = root.ok_or("empty XML document")?;
    merge_text(&mut root);
    Ok(XmlDocument { declaration, root })
}

fn merge_text(el: &mut Element) {
    let mut merged: Vec<Node> = Vec::with_capacity(el.children.len());
    for n in el.children.drain(..) {
        match (merged.last_mut(), n) {
            (Some(Node::Text(prev)), Node::Text(t)) => prev.push_str(&t),
            (_, Node::Element(mut e)) => {
                merge_text(&mut e);
                merged.push(Node::Element(e));
            }
            (_, other) => merged.push(other),
        }
    }
    el.children = merged;
}

fn resolve_entity(name: &str) -> String {
    match name {
        "amp" => "&".into(),
        "lt" => "<".into(),
        "gt" => ">".into(),
        "quot" => "\"".into(),
        "apos" => "'".into(),
        _ => {
            if let Some(hex) = name.strip_prefix("#x").or_else(|| name.strip_prefix("#X")) {
                u32::from_str_radix(hex, 16).ok().and_then(char::from_u32).map(|c| c.to_string()).unwrap_or_default()
            } else if let Some(dec) = name.strip_prefix('#') {
                dec.parse::<u32>().ok().and_then(char::from_u32).map(|c| c.to_string()).unwrap_or_default()
            } else {
                format!("&{name};")
            }
        }
    }
}

fn push_node(stack: &mut [Element], root: &mut Option<Element>, node: Node) {
    if let Some(top) = stack.last_mut() {
        top.children.push(node);
    } else if let Node::Element(e) = node {
        *root = Some(e);
    }
}

fn element_from_start(s: &quick_xml::events::BytesStart) -> Result<Element, String> {
    let name = String::from_utf8_lossy(s.name().as_ref()).to_string();
    let mut el = Element::new(&name);
    for a in s.attributes().with_checks(false) {
        let a = a.map_err(|e| e.to_string())?;
        let key = String::from_utf8_lossy(a.key.as_ref()).to_string();
        let raw = String::from_utf8_lossy(&a.value).to_string();
        let val = unescape_attr(&raw);
        el.attrs.push((key, val));
    }
    Ok(el)
}

fn unescape_attr(raw: &str) -> String {
    if !raw.contains('&') {
        return raw.to_string();
    }
    let mut out = String::with_capacity(raw.len());
    let mut rest = raw;
    while let Some(pos) = rest.find('&') {
        out.push_str(&rest[..pos]);
        let after = &rest[pos + 1..];
        if let Some(end) = after.find(';') {
            out.push_str(&resolve_entity(&after[..end]));
            rest = &after[end + 1..];
        } else {
            out.push('&');
            rest = after;
        }
    }
    out.push_str(rest);
    out
}

// ---------------------------------------------------------------- writing

pub fn escape_text(s: &str) -> String {
    let mut o = String::with_capacity(s.len());
    for c in s.chars() {
        match c {
            '&' => o.push_str("&amp;"),
            '<' => o.push_str("&lt;"),
            '>' => o.push_str("&gt;"),
            _ => o.push(c),
        }
    }
    o
}

pub fn escape_attr(s: &str) -> String {
    let mut o = String::with_capacity(s.len());
    for c in s.chars() {
        match c {
            '&' => o.push_str("&amp;"),
            '<' => o.push_str("&lt;"),
            '>' => o.push_str("&gt;"),
            '"' => o.push_str("&quot;"),
            '\n' => o.push_str("&#10;"),
            '\r' => o.push_str("&#13;"),
            '\t' => o.push_str("&#9;"),
            _ => o.push(c),
        }
    }
    o
}

/// Writes the document with two-space indentation, the layout Final Draft uses.
/// Text-bearing elements (mixed content) are written inline so their text is
/// never changed by indentation.
pub fn serialize(doc: &XmlDocument) -> String {
    let mut out = String::with_capacity(1 << 20);
    out.push_str(&doc.declaration);
    out.push('\n');
    write_element(&doc.root, 0, &mut out, true);
    out.push('\n');
    out
}

fn write_open(el: &Element, out: &mut String) {
    out.push('<');
    out.push_str(&el.name);
    for (k, v) in &el.attrs {
        out.push(' ');
        out.push_str(k);
        out.push_str("=\"");
        out.push_str(&escape_attr(v));
        out.push('"');
    }
}

fn write_element(el: &Element, depth: usize, out: &mut String, top_level: bool) {
    let indent = "  ".repeat(depth);
    out.push_str(&indent);
    write_inline_or_block(el, depth, out, top_level);
}

fn write_inline_or_block(el: &Element, depth: usize, out: &mut String, top_level: bool) {
    let indent = "  ".repeat(depth);
    write_open(el, out);
    if el.children.is_empty() {
        if el.open_close {
            out.push_str("></");
            out.push_str(&el.name);
            out.push('>');
        } else {
            out.push_str("/>");
        }
        return;
    }
    let structural = el.has_element_children()
        && el.children.iter().all(|n| match n {
            Node::Text(t) => t.trim().is_empty(),
            _ => true,
        });
    out.push('>');
    if structural {
        for n in &el.children {
            match n {
                Node::Element(c) => {
                    out.push('\n');
                    if top_level {
                        out.push('\n');
                    }
                    write_element(c, depth + 1, out, false);
                }
                Node::Comment(c) => {
                    out.push('\n');
                    out.push_str(&"  ".repeat(depth + 1));
                    out.push_str("<!--");
                    out.push_str(c);
                    out.push_str("-->");
                }
                Node::Pi(p) => {
                    out.push('\n');
                    out.push_str(&"  ".repeat(depth + 1));
                    out.push_str("<?");
                    out.push_str(p);
                    out.push_str("?>");
                }
                Node::CData(c) => {
                    out.push('\n');
                    out.push_str(&"  ".repeat(depth + 1));
                    out.push_str("<![CDATA[");
                    out.push_str(c);
                    out.push_str("]]>");
                }
                Node::Text(_) => {}
            }
        }
        out.push('\n');
        if top_level {
            out.push('\n');
        }
        out.push_str(&indent);
    } else {
        for n in &el.children {
            write_mixed(n, out);
        }
    }
    out.push_str("</");
    out.push_str(&el.name);
    out.push('>');
}

fn write_mixed(n: &Node, out: &mut String) {
    match n {
        Node::Text(t) => out.push_str(&escape_text(t)),
        Node::CData(c) => {
            out.push_str("<![CDATA[");
            out.push_str(c);
            out.push_str("]]>");
        }
        Node::Comment(c) => {
            out.push_str("<!--");
            out.push_str(c);
            out.push_str("-->");
        }
        Node::Pi(p) => {
            out.push_str("<?");
            out.push_str(p);
            out.push_str("?>");
        }
        Node::Element(e) => {
            write_open(e, out);
            if e.children.is_empty() && !e.open_close {
                out.push_str("/>");
            } else {
                out.push('>');
                for c in &e.children {
                    write_mixed(c, out);
                }
                out.push_str("</");
                out.push_str(&e.name);
                out.push('>');
            }
        }
    }
}

// Silence unused-import warnings for writer helpers kept for future use.
#[allow(dead_code)]
fn _unused(_: Writer<Vec<u8>>, _: BytesText, _: BytesCData, _: BytesDecl) {}

/// Structural comparison ignoring formatting whitespace between elements.
pub fn same_content(a: &Element, b: &Element) -> Result<(), String> {
    if a.name != b.name {
        return Err(format!("name {} != {}", a.name, b.name));
    }
    let mut aa = a.attrs.clone();
    let mut bb = b.attrs.clone();
    aa.sort();
    bb.sort();
    if aa != bb {
        return Err(format!("attributes differ on <{}>: {:?} vs {:?}", a.name, aa, bb));
    }
    let strip = |e: &Element| -> Vec<Node> {
        let structural = e.has_element_children();
        e.children
            .iter()
            .filter(|n| !(structural && matches!(n, Node::Text(t) if t.trim().is_empty())))
            .cloned()
            .collect()
    };
    let ca = strip(a);
    let cb = strip(b);
    if ca.len() != cb.len() {
        return Err(format!("child count differs on <{}>: {} vs {}", a.name, ca.len(), cb.len()));
    }
    for (x, y) in ca.iter().zip(cb.iter()) {
        match (x, y) {
            (Node::Element(ex), Node::Element(ey)) => same_content(ex, ey)?,
            (x, y) if x == y => {}
            (x, y) => return Err(format!("node differs in <{}>: {:?} vs {:?}", a.name, x, y)),
        }
    }
    Ok(())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn round_trip_keeps_everything() {
        let src = r#"<?xml version="1.0" encoding="UTF-8" standalone="no" ?>
<FinalDraft DocumentType="Script" Template="No" Version="6">
  <Content>
    <Paragraph Type="Action"><Text Style="Bold">A &amp; B &lt;x&gt;</Text><Text>	tab</Text></Paragraph>
    <Paragraph Type="Character"><Text>JO</Text></Paragraph>
  </Content>
  <Unknown a="1&quot;"><!-- note --><Deep x="y"/></Unknown>
</FinalDraft>"#;
        let d = parse(src).unwrap();
        let out = serialize(&d);
        let d2 = parse(&out).unwrap();
        same_content(&d.root, &d2.root).unwrap();
        assert!(out.contains("A &amp; B &lt;x&gt;"));
    }
}
