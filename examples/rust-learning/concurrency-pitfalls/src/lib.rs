use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{mpsc, Arc, Mutex};
use std::thread;

/// 按固定顺序（ID 从小到大）获取两把锁，避免 AB-BA 死锁
pub fn ordered_transfer(a: &Account, b: &Account, amount: i64) {
    let (first, second) = if a.id < b.id { (a, b) } else { (b, a) };
    let mut g1 = first.balance.lock().expect("first lock poisoned");
    let mut g2 = second.balance.lock().expect("second lock poisoned");

    if a.id < b.id {
        *g1 -= amount;
        *g2 += amount;
    } else {
        *g2 -= amount;
        *g1 += amount;
    }
}

pub struct Account {
    pub id: u64,
    pub balance: Mutex<i64>,
}

/// 用消息传递汇总结果，避免共享可变状态锁竞争
pub fn parallel_sum(values: &[i64], workers: usize) -> i64 {
    if values.is_empty() {
        return 0;
    }
    let chunk_size = values.len().div_ceil(workers.max(1));
    let (tx, rx) = mpsc::channel();

    thread::scope(|s| {
        for chunk in values.chunks(chunk_size) {
            let tx = tx.clone();
            s.spawn(move || {
                let partial: i64 = chunk.iter().sum();
                let _ = tx.send(partial);
            });
        }
        drop(tx);
        rx.iter().sum()
    })
}

/// 简单计数优先使用原子类型，而非重量级 `Mutex<usize>`
pub fn atomic_increment(threads: usize, per_thread: usize) -> usize {
    let counter = Arc::new(AtomicUsize::new(0));
    let mut handles = Vec::with_capacity(threads);

    for _ in 0..threads {
        let c = Arc::clone(&counter);
        handles.push(thread::spawn(move || {
            for _ in 0..per_thread {
                c.fetch_add(1, Ordering::Relaxed);
            }
        }));
    }

    for h in handles {
        h.join().expect("worker thread panicked");
    }

    counter.load(Ordering::Acquire)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn ordered_lock_prevents_deadlock() {
        let a = Arc::new(Account {
            id: 1,
            balance: Mutex::new(100),
        });
        let b = Arc::new(Account {
            id: 2,
            balance: Mutex::new(100),
        });

        let (a1, b1) = (Arc::clone(&a), Arc::clone(&b));
        let t1 = thread::spawn(move || {
            for _ in 0..100 {
                ordered_transfer(&a1, &b1, 1);
            }
        });

        let (a2, b2) = (Arc::clone(&a), Arc::clone(&b));
        let t2 = thread::spawn(move || {
            for _ in 0..100 {
                ordered_transfer(&b2, &a2, 1);
            }
        });

        t1.join().unwrap();
        t2.join().unwrap();

        let total = *a.balance.lock().unwrap() + *b.balance.lock().unwrap();
        assert_eq!(total, 200);
    }

    #[test]
    fn parallel_sum_matches_sequential() {
        let data: Vec<i64> = (1..=100).collect();
        assert_eq!(parallel_sum(&data, 4), 5050);
    }

    #[test]
    fn atomic_counter_is_exact() {
        assert_eq!(atomic_increment(4, 1_000), 4_000);
    }
}
