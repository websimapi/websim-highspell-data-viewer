// Save the current query to saved queries
function saveCurrentQuery() {
    // Get the current state
    const currentState = {
        source: dataStore.currentSource,
        view: dataStore.currentView,
        query: document.getElementById('searchInput').value.trim(),
        tabSpecificSearch: null // Initialize tab-specific search field
    };
    
    if (!currentState.source && !currentState.query) {
        showNotification('Nothing to save', 'warning');
        return;
    }
    
    // Get the tab-specific search query if one exists
    // based on the current data source
    if (currentState.source) {
        // Find which tab-specific search field to check based on data source
        let searchFieldId = null;
        
        switch (currentState.source) {
            case 'spelldefs':
                searchFieldId = 'spellSearch';
                break;
            case 'npcentitydefs':
                searchFieldId = 'npcSearch';
                break;
            case 'npcloot':
                searchFieldId = 'lootSearch';
                break;
            case 'shopdefs':
                searchFieldId = 'shopSearch';
                break;
            case 'pickpocketdefs':
                // Check if there's a specific search field for pickpocket
                const pickpocketSearch = document.getElementById('pickpocketSearch');
                if (pickpocketSearch) {
                    searchFieldId = 'pickpocketSearch';
                }
                break;
            case 'worldentitylootdefs':
                // Check if there's a search field for world entity loot
                const worldLootSearch = document.getElementById('worldLootSearch');
                if (worldLootSearch) {
                    searchFieldId = 'worldLootSearch';
                }
                break;
            case 'questdefs':
                // Check if there's a search field for quests
                const questSearch = document.getElementById('questSearch');
                if (questSearch) {
                    searchFieldId = 'questSearch';
                }
                break;
        }
        
        // If we identified a search field, get its value
        if (searchFieldId) {
            const searchField = document.getElementById(searchFieldId);
            if (searchField) {
                currentState.tabSpecificSearch = {
                    fieldId: searchFieldId,
                    value: searchField.value.trim()
                };
            }
        }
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
    
    // Set the search input for the main search
    if (query.state.query) {
        document.getElementById('searchInput').value = query.state.query;
    }
    
    // Set the data source first
    if (query.state.source) {
        // We need to select the data source before trying to set any tab-specific search
        selectDataSource(query.state.source);
        
        // Give some time for the UI to update after selecting the data source
        setTimeout(() => {
            // Set the view
            if (query.state.view) {
                setView(query.state.view);
            }
            
            // Set the tab-specific search if one was saved
            if (query.state.tabSpecificSearch && query.state.tabSpecificSearch.fieldId) {
                const tabSearchField = document.getElementById(query.state.tabSpecificSearch.fieldId);
                if (tabSearchField) {
                    tabSearchField.value = query.state.tabSpecificSearch.value;
                    
                    // Trigger the search function
                    const event = new Event('input', { bubbles: true });
                    tabSearchField.dispatchEvent(event);
                }
            }
            
            // If there's a query, perform the global search
            if (query.state.query) {
                performSearch();
            }
        }, 300); // Give the UI a little time to update
    } else {
        // If no source was specified, just perform the search
        if (query.state.query) {
            performSearch();
        }
    }
    
    showNotification(`Loaded query "${query.name}"`, 'success');
}