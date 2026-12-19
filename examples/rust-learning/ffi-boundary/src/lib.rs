use std::ffi::{CStr, CString, c_char, c_int};

/// 使用 `#[repr(C)]` 保证字段布局遵循 C ABI 规则
#[repr(C)]
#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub struct CPoint {
    pub x: c_int,
    pub y: c_int,
}

/// 构造以 NUL 结尾的 C 字符串，显式拒绝内部含有 `\0` 的输入
pub fn to_c_string(input: &str) -> Result<CString, &'static str> {
    CString::new(input).map_err(|_| "input contains interior nul byte")
}

/// 模拟接收来自外部 C 接口的只读字符串指针，并在安全边界内校验空指针与 UTF-8
///
/// # Safety
/// 当 `ptr` 非空时，必须指向以 `\0` 结尾且在本次调用期间有效的字节序列。
pub unsafe fn borrow_c_str<'a>(ptr: *const c_char) -> Result<Option<&'a str>, &'static str> {
    if ptr.is_null() {
        return Ok(None);
    }
    // SAFETY: 调用者已保证 `ptr` 非空、以 `\0` 结尾且在 `'a` 期间有效
    let c_str = unsafe { CStr::from_ptr(ptr) };
    c_str
        .to_str()
        .map(Some)
        .map_err(|_| "c string is not valid utf-8")
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::mem::{align_of, offset_of, size_of};

    #[test]
    fn repr_c_layout_matches_expectations() {
        assert_eq!(size_of::<CPoint>(), 2 * size_of::<c_int>());
        assert_eq!(align_of::<CPoint>(), align_of::<c_int>());
        assert_eq!(offset_of!(CPoint, x), 0);
        assert_eq!(offset_of!(CPoint, y), size_of::<c_int>());
    }

    #[test]
    fn c_string_rejects_interior_nul() {
        assert!(to_c_string("hello").is_ok());
        assert!(to_c_string("hel\0lo").is_err());
    }

    #[test]
    fn borrow_c_str_handles_null_and_valid_pointer() {
        // SAFETY: 空指针分支会立即返回 Ok(None)
        let null_res = unsafe { borrow_c_str(std::ptr::null()) };
        assert_eq!(null_res, Ok(None));

        let owned = to_c_string("rust-ffi").unwrap();
        // SAFETY: owned 在本作用域内有效且保证以 `\0` 结尾
        let valid_res = unsafe { borrow_c_str(owned.as_ptr()) };
        assert_eq!(valid_res, Ok(Some("rust-ffi")));
    }
}
