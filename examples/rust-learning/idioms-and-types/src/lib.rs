use std::marker::PhantomData;

// 1. Newtype 模式：避免原始 ID 混传
#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct UserId(pub u64);

#[derive(Debug, Clone, Copy, PartialEq, Eq, Hash)]
pub struct OrderId(pub u64);

// 2. TryFrom 领域校验
#[derive(Debug, PartialEq, Eq)]
pub struct Port(u16);

#[derive(Debug, PartialEq, Eq)]
pub struct InvalidPort;

impl TryFrom<u16> for Port {
    type Error = InvalidPort;

    fn try_from(value: u16) -> Result<Self, Self::Error> {
        if value == 0 {
            Err(InvalidPort)
        } else {
            Ok(Self(value))
        }
    }
}

// 3. Builder 模式
#[derive(Debug, PartialEq, Eq)]
pub struct RequestConfig {
    pub timeout_ms: u64,
    pub retries: u32,
}

#[derive(Default)]
pub struct RequestConfigBuilder {
    timeout_ms: Option<u64>,
    retries: Option<u32>,
}

impl RequestConfigBuilder {
    pub fn new() -> Self {
        Self::default()
    }

    pub fn timeout_ms(mut self, ms: u64) -> Self {
        self.timeout_ms = Some(ms);
        self
    }

    pub fn retries(mut self, n: u32) -> Self {
        self.retries = Some(n);
        self
    }

    pub fn build(self) -> RequestConfig {
        RequestConfig {
            timeout_ms: self.timeout_ms.unwrap_or(3_000),
            retries: self.retries.unwrap_or(2),
        }
    }
}

// 4. Typestate 模式
pub struct Draft;
pub struct Published;

pub struct Article<State> {
    title: String,
    _state: PhantomData<State>,
}

impl Article<Draft> {
    pub fn new(title: impl Into<String>) -> Self {
        Self {
            title: title.into(),
            _state: PhantomData,
        }
    }

    pub fn publish(self) -> Article<Published> {
        Article {
            title: self.title,
            _state: PhantomData,
        }
    }
}

impl Article<Published> {
    pub fn title(&self) -> &str {
        &self.title
    }
}

// 5. GAT 借用式迭代器
pub trait LendingIterator {
    type Item<'a>
    where
        Self: 'a;

    fn next_item(&mut self) -> Option<Self::Item<'_>>;
}

pub struct WindowIter<'slice, T> {
    slice: &'slice [T],
    window: usize,
    pos: usize,
}

impl<'slice, T> WindowIter<'slice, T> {
    pub fn new(slice: &'slice [T], window: usize) -> Self {
        Self {
            slice,
            window,
            pos: 0,
        }
    }
}

impl<T> LendingIterator for WindowIter<'_, T> {
    type Item<'a>
        = &'a [T]
    where
        Self: 'a;

    fn next_item(&mut self) -> Option<Self::Item<'_>> {
        if self.window == 0 || self.pos + self.window > self.slice.len() {
            return None;
        }
        let start = self.pos;
        self.pos += 1;
        Some(&self.slice[start..start + self.window])
    }
}

// 6. HRTB: 闭包必须对任意生命周期有效
pub fn apply_to_pair<F>(f: F) -> (usize, usize)
where
    F: for<'a> Fn(&'a str) -> usize,
{
    let a = String::from("rust");
    let b = String::from("engineering");
    (f(&a), f(&b))
}

// 7. Const 泛型固定维度矩阵
#[derive(Debug, PartialEq, Eq)]
pub struct Matrix<T, const R: usize, const C: usize> {
    pub data: [[T; C]; R],
}

impl<T: Copy + Default, const R: usize, const C: usize> Matrix<T, R, C> {
    pub fn transpose(&self) -> Matrix<T, C, R> {
        let mut out = [[T::default(); R]; C];
        for (r, row) in self.data.iter().enumerate() {
            for (c, &val) in row.iter().enumerate() {
                out[c][r] = val;
            }
        }
        Matrix { data: out }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn try_from_validates_port() {
        assert_eq!(Port::try_from(0), Err(InvalidPort));
        assert_eq!(Port::try_from(8080), Ok(Port(8080)));
    }

    #[test]
    fn builder_uses_defaults_and_overrides() {
        let cfg = RequestConfigBuilder::new().timeout_ms(500).build();
        assert_eq!(
            cfg,
            RequestConfig {
                timeout_ms: 500,
                retries: 2,
            }
        );
    }

    #[test]
    fn typestate_transitions_draft_to_published() {
        let draft = Article::new("Rust Idioms");
        let published = draft.publish();
        assert_eq!(published.title(), "Rust Idioms");
    }

    #[test]
    fn gat_lending_iterator_yields_windows() {
        let data = [1, 2, 3, 4];
        let mut iter = WindowIter::new(&data, 2);
        assert_eq!(iter.next_item(), Some(&[1, 2][..]));
        assert_eq!(iter.next_item(), Some(&[2, 3][..]));
        assert_eq!(iter.next_item(), Some(&[3, 4][..]));
        assert_eq!(iter.next_item(), None);
    }

    #[test]
    fn hrtb_works_for_any_local_lifetime() {
        assert_eq!(apply_to_pair(|s| s.len()), (4, 11));
    }

    #[test]
    fn const_generic_matrix_transpose() {
        let m = Matrix {
            data: [[1, 2, 3], [4, 5, 6]],
        };
        let t = m.transpose();
        assert_eq!(t.data, [[1, 4], [2, 5], [3, 6]]);
    }
}
