/**
 * GrocerIQ - In-Browser Reactive Database Engine
 * Zero-server, offline-first client-side storage engine using LocalStorage & pre-bundled 2-year data.
 * Uses lightweight delta/mutation persistence to stay well below browser storage quotas while
 * maintaining full persistence across page reloads.
 */

window.GrocerIQ_DB = (function() {
    const MUTATIONS_KEY = 'groceriq_mutations_v3';

    // In-memory complete data store
    let data = {};

    // Deltas tracked for persistent user changes
    let mutations = {
        inserts: {},     // { [tableName]: [ records... ] }
        updates: {},     // { [tableName]: { [id]: { ...fields } } }
        deletes: {},     // { [tableName]: [ ids... ] }
        overrides: {}    // { [tableName]: [ fullTable... ] } for small tables like ml_models
    };

    function init() {
        // 1. Load initial pre-bundled dataset
        if (window.GROCERIQ_INITIAL_DATA) {
            data = JSON.parse(JSON.stringify(window.GROCERIQ_INITIAL_DATA));
        } else {
            console.error('GROCERIQ_INITIAL_DATA not found. Starting with empty tables.');
            data = {
                roles: [], permissions: [], role_permissions: [], users: [],
                categories: [], products: [], suppliers: [], product_suppliers: [],
                sales_transactions: [], sales_transaction_items: [],
                inventory_logs: [], stock_adjustments: [],
                purchase_orders: [], purchase_order_items: [],
                ml_models: [], predictions: [], system_alerts: [],
                audit_logs: [], store_settings: []
            };
        }

        // 2. Load and apply persistent user mutations
        try {
            const savedMutations = localStorage.getItem(MUTATIONS_KEY);
            if (savedMutations) {
                mutations = JSON.parse(savedMutations);
                applyMutations();
            }
        } catch (e) {
            console.warn('Could not load stored mutations:', e);
            mutations = { inserts: {}, updates: {}, deletes: {}, overrides: {} };
        }
    }

    function applyMutations() {
        // Apply full table overrides (e.g. for ml_models)
        if (mutations.overrides) {
            for (const table in mutations.overrides) {
                data[table] = mutations.overrides[table];
            }
        }

        // Apply deletes
        if (mutations.deletes) {
            for (const table in mutations.deletes) {
                const idsToDelete = new Set(mutations.deletes[table].map(Number));
                if (data[table]) {
                    data[table] = data[table].filter(row => !idsToDelete.has(Number(row.id)));
                }
            }
        }

        // Apply updates
        if (mutations.updates) {
            for (const table in mutations.updates) {
                if (!data[table]) continue;
                const tableUpdates = mutations.updates[table];
                for (let i = 0; i < data[table].length; i++) {
                    const rowId = Number(data[table][i].id);
                    if (tableUpdates[rowId]) {
                        data[table][i] = { ...data[table][i], ...tableUpdates[rowId] };
                    }
                }
            }
        }

        // Apply inserts (prepended to list)
        if (mutations.inserts) {
            for (const table in mutations.inserts) {
                if (!data[table]) data[table] = [];
                const inserted = mutations.inserts[table];
                // Prepend inserted rows if not already present
                const existingIds = new Set(data[table].map(r => Number(r.id)));
                for (const row of inserted) {
                    if (!existingIds.has(Number(row.id))) {
                        data[table].unshift(row);
                        existingIds.add(Number(row.id));
                    }
                }
            }
        }
    }

    function saveMutations() {
        try {
            localStorage.setItem(MUTATIONS_KEY, JSON.stringify(mutations));
        } catch (e) {
            console.warn('LocalStorage mutation save failed:', e);
        }
    }

    function getTable(name) {
        return data[name] || [];
    }

    function setTable(name, list) {
        data[name] = list;
        // For small tables or generated predictions, save as override
        if (!mutations.overrides) mutations.overrides = {};
        mutations.overrides[name] = list;
        saveMutations();
    }

    function findById(name, id) {
        const list = getTable(name);
        return list.find(item => Number(item.id) === Number(id)) || null;
    }

    function insert(name, item) {
        const list = getTable(name);
        // Find highest existing ID
        let maxId = 0;
        for (let i = 0; i < list.length; i++) {
            const itId = Number(list[i].id) || 0;
            if (itId > maxId) maxId = itId;
        }

        const newRecord = {
            ...item,
            id: item.id ? Number(item.id) : (maxId + 1),
            created_at: item.created_at || new Date().toISOString()
        };

        list.unshift(newRecord);
        data[name] = list;

        // Track in mutations
        if (!mutations.inserts[name]) mutations.inserts[name] = [];
        mutations.inserts[name].unshift(newRecord);
        saveMutations();

        return newRecord;
    }

    function update(name, id, updates) {
        const list = getTable(name);
        const idx = list.findIndex(item => Number(item.id) === Number(id));
        if (idx === -1) return null;

        list[idx] = {
            ...list[idx],
            ...updates,
            updated_at: new Date().toISOString()
        };

        // Track in mutations
        if (!mutations.updates[name]) mutations.updates[name] = {};
        mutations.updates[name][Number(id)] = {
            ...(mutations.updates[name][Number(id)] || {}),
            ...updates,
            updated_at: list[idx].updated_at
        };
        saveMutations();

        return list[idx];
    }

    function remove(name, id) {
        let list = getTable(name);
        const initialLen = list.length;
        list = list.filter(item => Number(item.id) !== Number(id));
        if (list.length !== initialLen) {
            data[name] = list;

            // Track in mutations
            if (!mutations.deletes[name]) mutations.deletes[name] = [];
            if (!mutations.deletes[name].includes(Number(id))) {
                mutations.deletes[name].push(Number(id));
            }
            // Remove from inserts/updates if was newly inserted
            if (mutations.inserts[name]) {
                mutations.inserts[name] = mutations.inserts[name].filter(r => Number(r.id) !== Number(id));
            }
            if (mutations.updates[name]) {
                delete mutations.updates[name][Number(id)];
            }
            saveMutations();
            return true;
        }
        return false;
    }

    function resetToDefault() {
        try {
            localStorage.removeItem(MUTATIONS_KEY);
            localStorage.removeItem('groceriq_store_db_v1');
        } catch (_) {}
        mutations = { inserts: {}, updates: {}, deletes: {}, overrides: {} };
        if (window.GROCERIQ_INITIAL_DATA) {
            data = JSON.parse(JSON.stringify(window.GROCERIQ_INITIAL_DATA));
            return true;
        }
        return false;
    }

    // Initialize immediately
    init();

    return {
        getTable,
        setTable,
        findById,
        insert,
        update,
        remove,
        resetToDefault,
        getRawData: () => data
    };
})();
