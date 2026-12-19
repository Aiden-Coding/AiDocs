use std::borrow::Cow;
use std::cell::RefCell;
use std::rc::{Rc, Weak};

/// 只需读取时借用 `&str`，避免不必要的 `String` 克隆
pub fn first_word(text: &str) -> &str {
    text.split_whitespace().next().unwrap_or("")
}

/// 多数路径零分配，仅在需要修改时分配新 `String`
pub fn normalize_tabs(input: &str) -> Cow<'_, str> {
    if input.contains('\t') {
        Cow::Owned(input.replace('\t', "    "))
    } else {
        Cow::Borrowed(input)
    }
}

/// 避免 `Rc` 强引用循环泄漏：子节点用 `Weak` 指向父节点
#[derive(Debug)]
pub struct TreeNode {
    pub value: i32,
    pub parent: RefCell<Weak<TreeNode>>,
    pub children: RefCell<Vec<Rc<TreeNode>>>,
}

impl TreeNode {
    pub fn new(value: i32) -> Rc<Self> {
        Rc::new(Self {
            value,
            parent: RefCell::new(Weak::new()),
            children: RefCell::new(Vec::new()),
        })
    }

    pub fn add_child(parent: &Rc<Self>, child: Rc<Self>) {
        *child.parent.borrow_mut() = Rc::downgrade(parent);
        parent.children.borrow_mut().push(child);
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn nll_allows_mut_borrow_after_last_read() {
        let mut text = String::from("hello");
        let read_only = &text;
        assert_eq!(first_word(read_only), "hello");

        // read_only 的借用区间在上一行结束，此处可安全可变借用
        let writable = &mut text;
        writable.push_str(", Rust");
        assert_eq!(writable, "hello, Rust");
    }

    #[test]
    fn cow_borrows_when_unchanged_and_owns_when_modified() {
        let borrowed = normalize_tabs("no tabs here");
        assert!(matches!(borrowed, Cow::Borrowed(_)));
        assert_eq!(borrowed, "no tabs here");

        let owned = normalize_tabs("a\tb");
        assert!(matches!(owned, Cow::Owned(_)));
        assert_eq!(owned, "a    b");
    }

    #[test]
    fn weak_parent_prevents_reference_cycle() {
        let leaf = TreeNode::new(3);
        let branch = TreeNode::new(5);
        TreeNode::add_child(&branch, Rc::clone(&leaf));

        assert_eq!(Rc::strong_count(&branch), 1);
        assert_eq!(Rc::weak_count(&branch), 1);
        assert_eq!(leaf.parent.borrow().upgrade().map(|p| p.value), Some(5));

        drop(branch);
        assert!(leaf.parent.borrow().upgrade().is_none());
    }

    #[test]
    fn refcell_double_borrow_mut_detected_at_runtime() {
        let cell = RefCell::new(10);
        let _first = cell.borrow_mut();
        assert!(cell.try_borrow_mut().is_err());
    }
}
