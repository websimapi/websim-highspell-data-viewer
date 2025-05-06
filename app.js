// Save the current query to saved queries
function saveCurrentQuery() {
    // Get the current state
    const currentState = {
        source: dataStore.currentSource,
        view: dataStore.currentView,
        query: document.getElementById('searchInput').value.trim()
    };
    
    if (!currentState.source && !currentState.query) {
        showNotification('Nothing to save', 'warning');
        return;
    }
    
    // Save tab-specific search states
    currentState.tabSearches = {};
    
    // Check for NPC search
    const npcSearch = document.getElementById('npcSearch');
    if (npcSearch) {
        currentState.tabSearches.npcSearch = npcSearch.value.trim();
    }
    
    // Check for spell search
    const spellSearch = document.getElementById('spellSearch');
    if (spellSearch) {
        currentState.tabSearches.spellSearch = spellSearch.value.trim();
    }
    
    // Check for shop search
    const shopSearch = document.getElementById('shopSearch');
    if (shopSearch) {
        currentState.tabSearches.shopSearch = shopSearch.value.trim();
    }
    
    // Check for loot search
    const lootSearch = document.getElementById('lootSearch');
    if (lootSearch) {
        currentState.tabSearches.lootSearch = lootSearch.value.trim();
    }
    
    // Check for pickpocket filters
    const minLevel = document.getElementById('minLevel');
    if (minLevel) {
        currentState.tabSearches.minLevel = minLevel.value;
    }
    
    // Check for world loot filters
    const filterType = document.getElementById('filterType');
    if (filterType) {
        currentState.tabSearches.filterType = filterType.value;
    }
    
    // Save active category filters
    const activeCategoryFilter = document.querySelector('.loot-category-filter.active, .spell-type-filter.active, .npc-category-filter.active, .shop-category-filter.active');
    if (activeCategoryFilter) {
        currentState.tabSearches.activeCategory = {
            type: activeCategoryFilter.classList.contains('loot-category-filter') ? 'loot' :
                  activeCategoryFilter.classList.contains('spell-type-filter') ? 'spell' :
                  activeCategoryFilter.classList.contains('npc-category-filter') ? 'npc' :
                  activeCategoryFilter.classList.contains('shop-category-filter') ? 'shop' : null,
            category: activeCategoryFilter.getAttribute('data-category') || 'all',
            dataType: activeCategoryFilter.getAttribute('data-type') || null
        };
    }
    
    // Prompt for a name
    const queryName = prompt('Enter a name for this query:');
    if (!queryName) return;
    
    // Get saved queries from localStorage
    let savedQueries = JSON.parse(localStorage.getItem('savedQueries') || '[]');
    
    // Add the new query
    savedQueries.push({
        name: queryName,
        timestamp: Date.now(),
        state: currentState
    });
    
    // Save back to localStorage
    localStorage.setItem('savedQueries', JSON.stringify(savedQueries));
    
    // Update saved queries list
    updateSavedQueriesList();
    
    showNotification(`Query "${queryName}" saved successfully`, 'success');
}

// Load a saved query
function loadSavedQuery(index) {
    const savedQueries = JSON.parse(localStorage.getItem('savedQueries') || '[]');
    const query = savedQueries[index];
    
    if (!query) return;
    
    // Set the search input
    if (query.state.query) {
        document.getElementById('searchInput').value = query.state.query;
    }
    
    // Set the data source
    if (query.state.source) {
        selectDataSource(query.state.source);
    }
    
    // Set the view
    if (query.state.view) {
        setView(query.state.view);
    }
    
    // If there's a query, perform the search
    if (query.state.query) {
        performSearch();
    }
    
    // Load tab-specific search states
    if (query.state.tabSearches) {
        // We need to let the UI render before applying the tab-specific searches
        setTimeout(() => {
            applyTabSearches(query.state.tabSearches);
        }, 300);
    }
    
    showNotification(`Loaded query "${query.name}"`, 'success');
}

/**
 * Apply tab-specific search values from a saved query
 * @param {Object} tabSearches - The saved tab search values
 */
function applyTabSearches(tabSearches) {
    // Apply NPC search
    if (tabSearches.npcSearch) {
        const npcSearch = document.getElementById('npcSearch');
        if (npcSearch) {
            npcSearch.value = tabSearches.npcSearch;
            // Trigger the search
            const event = new Event('input', { bubbles: true });
            npcSearch.dispatchEvent(event);
        }
    }
    
    // Apply spell search
    if (tabSearches.spellSearch) {
        const spellSearch = document.getElementById('spellSearch');
        if (spellSearch) {
            spellSearch.value = tabSearches.spellSearch;
            // Trigger the search
            const event = new Event('input', { bubbles: true });
            spellSearch.dispatchEvent(event);
        }
    }
    
    // Apply shop search
    if (tabSearches.shopSearch) {
        const shopSearch = document.getElementById('shopSearch');
        if (shopSearch) {
            shopSearch.value = tabSearches.shopSearch;
            // Trigger the search
            const event = new Event('input', { bubbles: true });
            shopSearch.dispatchEvent(event);
        }
    }
    
    // Apply loot search
    if (tabSearches.lootSearch) {
        const lootSearch = document.getElementById('lootSearch');
        if (lootSearch) {
            lootSearch.value = tabSearches.lootSearch;
            // Trigger the search
            const event = new Event('input', { bubbles: true });
            lootSearch.dispatchEvent(event);
        }
    }
    
    // Apply pickpocket filters
    if (tabSearches.minLevel) {
        const minLevel = document.getElementById('minLevel');
        if (minLevel) {
            minLevel.value = tabSearches.minLevel;
        }
        
        // Trigger filter application
        const applyBtn = document.getElementById('applyPickpocketFilters');
        if (applyBtn) {
            applyBtn.click();
        }
    }
    
    // Apply world loot filters
    if (tabSearches.filterType) {
        const filterType = document.getElementById('filterType');
        if (filterType) {
            filterType.value = tabSearches.filterType;
        }
        
        // Trigger filter application
        const applyBtn = document.getElementById('applyWorldLootFilters');
        if (applyBtn) {
            applyBtn.click();
        }
    }
    
    // Apply category filters
    if (tabSearches.activeCategory) {
        const { type, category, dataType } = tabSearches.activeCategory;
        let selector;
        
        switch (type) {
            case 'loot':
                selector = `.loot-category-filter[data-category="${category}"]`;
                break;
            case 'spell':
                selector = `.spell-type-filter[data-category="${category}"]`;
                break;
            case 'npc':
                selector = `.npc-category-filter[data-category="${category}"]`;
                break;
            case 'shop':
                selector = `.shop-category-filter[data-category="${category}"]`;
                break;
        }
        
        if (selector) {
            const filterBtn = document.querySelector(selector);
            if (filterBtn) {
                filterBtn.click();
            }
        }
    }
}