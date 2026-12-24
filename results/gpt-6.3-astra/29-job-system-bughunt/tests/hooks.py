"""Insert scheduling points into temporary copies only. Match exactly once."""
def instrument(src, old):
    def change(was, now):
        nonlocal src
        if src.count(was) != 1:
            raise ValueError(f'unexpected header at {was!r}')
        src = src.replace(was, now)

    def before(anchor, code):
        change(anchor, code + '\n        ' + anchor)

    def after(anchor, code):
        change(anchor, anchor + '\n        ' + code)

    change('std::thread::hardware_concurrency()', 'probe::hardware()')
    after('probe::hardware() - 1)) {' if old else 'workers = default_workers()) {',
          'probe::workers(workers);')
    create = 'threads_.emplace_back([this, i] { worker(' + ('i' if old else 'i + 1') + '); });'
    change(create, '{ probe::starting(); ' + create + ' }')
    before('run(c, [begin, end, &fn]', 'probe::range(begin, end);')
    if old:
        before('return slots_[t & (N - 1)];', 'probe::pause("wrap");')
        before('bottom_.store(b, std::memory_order_relaxed);', 'probe::pause("pop");')
        change('after.next.store(job, std::memory_order_release);',
               '{ probe::pause("register"); after.next.store(job, std::memory_order_release); }')
        before('if (Job* next = c->next.exchange', 'probe::pause("lifetime");')
        change('wake_.wait(lock);', '{ probe::park(); wake_.wait(lock); }')
        after('wake_.notify_all();', 'probe::notified();')
        after('queues_[t_index]->push(job);', 'probe::pause("ready");')
        change('if (job) queued_.fetch_sub(1, std::memory_order_relaxed);',
               'if (job) probe::count(queued_.fetch_sub(1, std::memory_order_relaxed));')
    else:
        after('top_.store(t + 1, std::memory_order_release);', 'probe::pause("wrap");')
        after('if (empty_hint()) return nullptr;', 'probe::pause("pop");')
        before('std::lock_guard lock(after.gate);', 'probe::pause("register");')
        after('Job* next = complete(c);', 'probe::pause("lifetime");')
        change('ready_.wait(0, std::memory_order_relaxed);',
               '{ probe::park(); ready_.wait(0, std::memory_order_relaxed); }')
        after('ready_.notify_all();', 'probe::notified();')
        after('else queues_[i]->push(job);', 'probe::pause("ready");')
        change('if (job) ready_.fetch_sub(1, std::memory_order_relaxed);',
               'if (job) probe::count(ready_.fetch_sub(1, std::memory_order_relaxed));')
    return src
