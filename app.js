// Save the current query to saved queries
function saveCurrentQuery() {
    // Get the current state
    const currentState = {
        source: dataStore.currentSource,
        view: dataStore.currentView,
        query: document.getElementById('searchInput').value.trim(),
        tabState: {} // New property to store tab-specific state
    };
    
    if (!currentState.source && !currentState.query) {
        showNotification('Nothing to save', 'warning');
        return;
    }
    
    // Add tab-specific filter states based on current source
    if (currentState.source === 'npcloot') {
        // Save loot table specific state
        currentState.tabState = {
            // Store the active category filter
            activeCategory: document.querySelector('.loot-category-filter.active')?.getAttribute('data-category') || 'all',
            // Store the active sort option
            activeSort: document.querySelector('.loot-sort-option.active')?.getAttribute('data-sort') || 'id',
            // Store the loot search term
            lootSearchTerm: document.getElementById('lootSearch')?.value || ''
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
    
    // Process tab-specific state after the main data is loaded
    // Use setTimeout to ensure DOM is updated after data is loaded
    setTimeout(() => {
        if (query.state.tabState && query.state.source === 'npcloot') {
            // Restore loot table specific state
            
            // Restore category filter
            if (query.state.tabState.activeCategory) {
                const categoryBtn = document.querySelector(`.loot-category-filter[data-category="${query.state.tabState.activeCategory}"]`);
                if (categoryBtn) {
                    // Update button UI
                    document.querySelectorAll('.loot-category-filter').forEach(btn => {
                        btn.classList.remove('active');
                    });
                    categoryBtn.classList.add('active');
                    
                    // Apply the filter
                    filterLootByCategory(query.state.tabState.activeCategory);
                }
            }
            
            // Restore sort option
            if (query.state.tabState.activeSort) {
                const sortBtn = document.querySelector(`.loot-sort-option[data-sort="${query.state.tabState.activeSort}"]`);
                if (sortBtn) {
                    // Update button UI
                    document.querySelectorAll('.loot-sort-option').forEach(btn => {
                        btn.classList.remove('active');
                    });
                    sortBtn.classList.add('active');
                    
                    // Apply the sort
                    sortLootTables(query.state.tabState.activeSort);
                }
            }
            
            // Restore loot search
            if (query.state.tabState.lootSearchTerm) {
                const searchInput = document.getElementById('lootSearch');
                if (searchInput) {
                    searchInput.value = query.state.tabState.lootSearchTerm;
                    // Trigger the search
                    searchLootTables(query.state.tabState.lootSearchTerm);
                }
            }
        }
    }, 500); // Give enough time for the data to load and render
    
    // If there's a query, perform the search
    if (query.state.query) {
        performSearch();
    }
    
    showNotification(`Loaded query "${query.name}"`, 'success');
}