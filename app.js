// Set up event listeners
function setupEventListeners() {
    // Initialize the spell renderer
    initSpellRenderer();
    
    // Sidebar toggle
    document.getElementById('toggleSidebar').addEventListener('click', () => {
        const sidebar = document.querySelector('.sidebar');
        
        // Check if we're on a mobile screen
        if (window.innerWidth <= 576) {
            sidebar.classList.toggle('open');
        } else {
            sidebar.classList.toggle('collapsed');
        }
    });
    
    // Add a resize listener to handle sidebar state on screen size changes
    window.addEventListener('resize', () => {
        const sidebar = document.querySelector('.sidebar');
        
        if (window.innerWidth > 576) {
            // On larger screens, remove 'open' class
            sidebar.classList.remove('open');
        } else {
            // On smaller screens, remove 'collapsed' class
            sidebar.classList.remove('collapsed');
        }
    });
    
    // Data source selection - FIX: Make the entire li element clickable including the count in parentheses
    document.getElementById('dataSources').addEventListener('click', (e) => {
        // Find the closest li parent element no matter where the user clicked within it
        const listItem = e.target.closest('li');
        if (listItem) {
            const source = listItem.getAttribute('data-source');
            selectDataSource(source);
            
            // Update active class
            document.querySelectorAll('#dataSources li').forEach(li => {
                li.classList.remove('active');
            });
            listItem.classList.add('active');
        }
    });
    
    // View toggles
    document.getElementById('tableView').addEventListener('click', () => setView('table'));
    document.getElementById('cardView').addEventListener('click', () => setView('card'));
    document.getElementById('chartView').addEventListener('click', () => setView('chart'));
    document.getElementById('mapView').addEventListener('click', () => setView('map')); // Add map view toggle
    
    // AI Assistant toggle
    document.getElementById('toggleAIAssistant').addEventListener('click', toggleAIAssistant);
    document.getElementById('closeAssistant').addEventListener('click', toggleAIAssistant);
    
    // Search functionality
    document.getElementById('searchButton').addEventListener('click', performSearch);
    document.getElementById('searchInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') performSearch();
    });
    
    // AI chat
    document.getElementById('sendToAI').addEventListener('click', sendMessageToAI);
    document.getElementById('assistantInput').addEventListener('keypress', (e) => {
        if (e.key === 'Enter') sendMessageToAI();
    });
    
    // Saved queries
    document.getElementById('saveCurrentQuery').addEventListener('click', saveCurrentQuery);
    
    // Export and Import query buttons
    document.getElementById('exportQueries').addEventListener('click', exportQueriesToFile);
    document.getElementById('importQueries').addEventListener('click', triggerImportQueriesFile);
    document.getElementById('importQueriesFile').addEventListener('change', handleImportQueriesFile);
}