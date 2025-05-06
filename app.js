// Import the spell renderer module
import { initSpellRenderer, renderSpells } from './spellRenderer.js';
// Import the NPC renderer module
import { initNpcRenderer, renderNpcs } from './npcRenderer.js';

// Global data store
const dataStore = {
    currentSource: null,
    currentData: null,
    // References to loaded data
    specialcoordinatesdefs: null,
    pickpocketdefs: null,
    worldentitylootdefs: null,
    spelldefs: null,
    questdefs: null,
    npcentitydefs: null,
    npcloot: null,
    shopdefs: null
};

// Initialize the application
async function initApp() {
    setupEventListeners();
    try {
        await loadAllData();
        updateDataSourcesList();
        
        // Initialize specialized renderers with dataStore
        initNpcRenderer(dataStore);
        initSpellRenderer();
        
        // Initialize with a placeholder
        document.getElementById('resultsContainer').innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-database-gear"></i>
                <h3>Select a data source or ask a question</h3>
                <p>Use the sidebar to browse data sources or type a query to search across all data.</p>
            </div>
        `;
    } catch (error) {
        console.error("Failed to initialize app:", error);
        showNotification("Failed to load application data. Please refresh the page.", "error");
    }
}

// Load all data sources
async function loadAllData() {
    try {
        // Use Promise.allSettled to load all data without failing if one source fails
        const results = await Promise.allSettled([
            fetchData('specialcoordinatesdefs'),
            fetchData('pickpocketdefs'),
            fetchData('worldentitylootdefs'),
            fetchData('worldentities'),
            fetchData('spelldefs'),
            fetchData('questdefs'),
            fetchData('npcentitydefs'),
            fetchData('npcloot'),
            fetchData('shopdefs')
        ]);
        
        // Process results and store in dataStore
        results.forEach((result, index) => {
            if (result.status === 'fulfilled') {
                const sources = [
                    'specialcoordinatesdefs', 'pickpocketdefs', 'worldentitylootdefs', 
                    'worldentities', 'spelldefs', 'questdefs', 'npcentitydefs', 
                    'npcloot', 'shopdefs'
                ];
                dataStore[sources[index]] = result.value;
            } else {
                console.error(`Failed to load ${sources[index]}:`, result.reason);
            }
        });
        
        return true;
    } catch (error) {
        console.error("Error loading all data:", error);
        throw error;
    }
}

// Fetch data from a specific source
async function fetchData(source) {
    try {
        const response = await fetch(`/${source}.json`);
        if (!response.ok) {
            throw new Error(`Failed to fetch ${source}: ${response.statusText}`);
        }
        return await response.json();
    } catch (error) {
        console.error(`Error fetching ${source}:`, error);
        throw error;
    }
}

// Setup event listeners
function setupEventListeners() {
    // Data source selection
    document.getElementById('dataSources').addEventListener('click', (e) => {
        if (e.target.tagName === 'LI') {
            const source = e.target.getAttribute('data-source');
            if (source) {
                selectDataSource(source);
                
                // Update active state
                document.querySelectorAll('#dataSources li').forEach(item => {
                    item.classList.remove('active');
                });
                e.target.classList.add('active');
            }
        }
    });
    
    // View controls
    document.getElementById('tableView').addEventListener('click', () => switchView('table'));
    document.getElementById('cardView').addEventListener('click', () => switchView('card'));
    document.getElementById('chartView').addEventListener('click', () => switchView('chart'));
    if (document.getElementById('mapView')) {
        document.getElementById('mapView').addEventListener('click', () => switchView('map'));
    }
    
    // Toggle sidebar
    document.getElementById('toggleSidebar').addEventListener('click', toggleSidebar);
    
    // AI Assistant toggle
    document.getElementById('toggleAIAssistant').addEventListener('click', toggleAIAssistant);
    document.getElementById('closeAssistant').addEventListener('click', toggleAIAssistant);
    
    // Search button
    document.getElementById('searchButton').addEventListener('click', () => {
        const query = document.getElementById('searchInput').value;
        if (query.trim()) {
            searchData(query);
        }
    });
    
    // Search input - search on Enter key
    document.getElementById('searchInput').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            const query = e.target.value;
            if (query.trim()) {
                searchData(query);
            }
        }
    });
    
    // AI Assistant input
    document.getElementById('assistantInput').addEventListener('keydown', (e) => {
        if (e.key === 'Enter') {
            const query = e.target.value;
            if (query.trim()) {
                sendToAI(query);
                e.target.value = '';
            }
        }
    });
    
    // Send to AI button
    document.getElementById('sendToAI').addEventListener('click', () => {
        const input = document.getElementById('assistantInput');
        const query = input.value;
        if (query.trim()) {
            sendToAI(query);
            input.value = '';
        }
    });
    
    // Save query button
    document.getElementById('saveCurrentQuery').addEventListener('click', saveCurrentQuery);
    
    // Saved queries
    document.getElementById('savedQueries').addEventListener('click', (e) => {
        if (e.target.tagName === 'LI') {
            const queryIndex = e.target.getAttribute('data-index');
            if (queryIndex) {
                loadSavedQuery(parseInt(queryIndex));
                
                // Update active state
                document.querySelectorAll('#savedQueries li').forEach(item => {
                    item.classList.remove('active');
                });
                e.target.classList.add('active');
            }
        }
    });
}

// Select and display data from a specific source
function selectDataSource(source) {
    if (!dataStore[source]) {
        showNotification(`Data source "${source}" not available`, "error");
        return;
    }
    
    // Store current source and data
    dataStore.currentSource = source;
    dataStore.currentData = dataStore[source];
    
    // Render the data
    renderData(source, dataStore[source]);
}

// Render data based on type
function renderData(source, data) {
    const container = document.getElementById('resultsContainer');
    container.innerHTML = '<div class="loading"><div class="loading-spinner"></div></div>';
    
    // Reset details panel
    document.getElementById('dataDetails').classList.remove('open');
    
    setTimeout(() => {
        try {
            // Check for specialized renderers based on data source
            if (source === 'spelldefs') {
                renderSpells(data, container);
            }
            else if (source === 'npcentitydefs') {
                renderNpcs(data, container);
            }
            else if (Array.isArray(data)) {
                // Default rendering for array data
                renderTableView(data, container);
            }
            else if (typeof data === 'object') {
                // Handle nested objects like pickpocketdefs
                const extractedData = extractNestedArrayData(data);
                if (extractedData) {
                    renderTableView(extractedData, container);
                } else {
                    renderObjectView(data, container);
                }
            }
            else {
                container.innerHTML = `
                    <div class="placeholder-message">
                        <i class="bi bi-exclamation-triangle"></i>
                        <h3>Unsupported data format</h3>
                        <p>The selected data source has an unsupported format.</p>
                    </div>
                `;
            }
        } catch (error) {
            console.error("Error rendering data:", error);
            container.innerHTML = `
                <div class="placeholder-message">
                    <i class="bi bi-exclamation-triangle"></i>
                    <h3>Error rendering data</h3>
                    <p>${error.message}</p>
                </div>
            `;
        }
    }, 100);
}

// Extract nested array data (e.g., from pickpocketdefs structure)
function extractNestedArrayData(data) {
    // Look for common nested array patterns
    for (const key in data) {
        if (Array.isArray(data[key]) && data[key].length > 0) {
            return data[key];
        }
    }
    return null;
}

// Render table view for array data
function renderTableView(data, container) {
    if (!Array.isArray(data) || data.length === 0) {
        container.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-table"></i>
                <h3>No data available</h3>
                <p>The selected data source is empty or not in the expected format.</p>
            </div>
        `;
        return;
    }
    
    // Get columns from the first item
    const columns = Object.keys(data[0]);
    
    const tableHTML = `
        <table class="data-table">
            <thead>
                <tr>
                    ${columns.map(col => `<th>${formatColumnName(col)}</th>`).join('')}
                </tr>
            </thead>
            <tbody>
                ${data.map(item => `
                    <tr data-id="${item._id || ''}">
                        ${columns.map(col => `<td>${formatCellValue(item[col])}</td>`).join('')}
                    </tr>
                `).join('')}
            </tbody>
        </table>
    `;
    
    container.innerHTML = tableHTML;
    
    // Add click event for rows
    container.querySelectorAll('tr[data-id]').forEach(row => {
        row.addEventListener('click', () => {
            const id = row.getAttribute('data-id');
            const item = data.find(i => i._id == id);
            if (item) {
                showItemDetails(item);
            }
        });
    });
}

// Format column name for display
function formatColumnName(col) {
    if (col === '_id') return 'ID';
    
    return col
        .replace(/([A-Z])/g, ' $1') // Add space before capital letters
        .replace(/^./, str => str.toUpperCase()); // Capitalize first letter
}

// Format cell value for display
function formatCellValue(value) {
    if (value === null || value === undefined) {
        return '-';
    }
    
    if (typeof value === 'object') {
        if (Array.isArray(value)) {
            return `[Array: ${value.length}]`;
        }
        return '{Object}';
    }
    
    if (typeof value === 'boolean') {
        return value ? '✓' : '✗';
    }
    
    return value;
}

// Show details for a specific item
function showItemDetails(item) {
    const detailsPanel = document.getElementById('dataDetails');
    detailsPanel.classList.add('open');
    
    let detailsHTML = `
        <div class="details-header">
            <h3>${item.name || item.desc || `Item #${item._id}`}</h3>
            <button id="closeDetails" class="btn btn-sm btn-outline-secondary">
                <i class="bi bi-x-lg"></i>
            </button>
        </div>
        <div class="details-content">
    `;
    
    for (const [key, value] of Object.entries(item)) {
        if (key === 'name' || key === 'desc') continue; // Skip name/desc as they're in the header
        
        detailsHTML += `
            <div class="detail-item">
                <div class="detail-label">${formatColumnName(key)}</div>
                <div class="detail-value">${formatDetailValue(value, key)}</div>
            </div>
        `;
    }
    
    detailsHTML += `
        </div>
        <div class="details-actions">
            <button id="analyzeItem" class="btn btn-primary">
                <i class="bi bi-robot"></i> Get AI Insights
            </button>
        </div>
    `;
    
    detailsPanel.innerHTML = detailsHTML;
    
    // Set up close button
    document.getElementById('closeDetails').addEventListener('click', () => {
        detailsPanel.classList.remove('open');
    });
    
    // Set up AI analysis
    document.getElementById('analyzeItem').addEventListener('click', async () => {
        const analyzeBtn = document.getElementById('analyzeItem');
        analyzeBtn.disabled = true;
        analyzeBtn.innerHTML = `<i class="bi bi-hourglass-split"></i> Analyzing...`;
        
        try {
            if (window.aiAssistant) {
                const insights = await window.aiAssistant.analyzeItem(dataStore.currentSource, item);
                
                // Add insights to the details panel
                const insightsSection = document.createElement('div');
                insightsSection.className = 'ai-insights mt-3';
                insightsSection.innerHTML = `
                    <h4><i class="bi bi-lightbulb"></i> AI Insights</h4>
                    <div class="insights-content">${marked.parse(insights)}</div>
                `;
                
                // Replace the button with the insights
                document.querySelector('.details-actions').replaceWith(insightsSection);
            } else {
                throw new Error("AI Assistant not available");
            }
        } catch (error) {
            console.error("Error getting AI insights:", error);
            analyzeBtn.innerHTML = `<i class="bi bi-exclamation-triangle"></i> Error analyzing item`;
            setTimeout(() => {
                analyzeBtn.disabled = false;
                analyzeBtn.innerHTML = `<i class="bi bi-robot"></i> Get AI Insights`;
            }, 2000);
        }
    });
}

// Format value for details view
function formatDetailValue(value, key) {
    if (value === null || value === undefined) {
        return '<span class="text-muted">Not specified</span>';
    }
    
    if (Array.isArray(value)) {
        if (value.length === 0) {
            return '<span class="text-muted">Empty array</span>';
        }
        
        return `
            <div class="array-items">
                ${value.map((item, index) => `
                    <div class="array-item">
                        <div class="array-index">[${index}]</div>
                        <div class="array-value">${formatDetailValue(item)}</div>
                    </div>
                `).join('')}
            </div>
        `;
    }
    
    if (typeof value === 'object' && value !== null) {
        return `
            <div class="object-properties">
                ${Object.entries(value).map(([k, v]) => `
                    <div class="object-property">
                        <div class="property-key">${k}:</div>
                        <div class="property-value">${formatDetailValue(v)}</div>
                    </div>
                `).join('')}
            </div>
        `;
    }
    
    if (typeof value === 'boolean') {
        return value ? 
            '<span class="badge bg-success">Yes</span>' : 
            '<span class="badge bg-danger">No</span>';
    }
    
    // Format strings that look like item IDs or references
    if (key.toLowerCase().includes('id') && typeof value === 'number') {
        return `<span class="id-badge">${value}</span>`;
    }
    
    return value.toString();
}

// Switch view type (table, card, chart)
function switchView(viewType) {
    // Update active button
    document.querySelectorAll('.view-controls button').forEach(btn => {
        btn.classList.remove('active');
    });
    document.getElementById(`${viewType}View`).classList.add('active');
    
    // Re-render with the new view type if we have data
    if (dataStore.currentSource && dataStore.currentData) {
        renderData(dataStore.currentSource, dataStore.currentData);
    }
}

// Toggle sidebar
function toggleSidebar() {
    const sidebar = document.querySelector('.sidebar');
    sidebar.classList.toggle('collapsed');
    
    // Adjust main content margin
    const mainContent = document.querySelector('.main-content');
    mainContent.style.marginLeft = sidebar.classList.contains('collapsed') ? '60px' : '';
}

// Toggle AI assistant
function toggleAIAssistant() {
    const assistant = document.getElementById('aiAssistant');
    assistant.classList.toggle('open');
}

// Initialize the AI assistant
const aiAssistant = {
    // Send a query to the AI and get a response
    async sendQuery(query) {
        try {
            // In a real app, this would make an API call to a language model
            // For demo purposes, we'll simulate a response
            return new Promise(resolve => {
                setTimeout(() => {
                    resolve(`I analyzed your query: "${query}".

Based on the current data, I can provide some insights about this topic. Would you like me to focus on a specific aspect?`);
                }, 1000);
            });
        } catch (error) {
            console.error("Error sending query to AI:", error);
            throw error;
        }
    },
    
    // Analyze an item and provide insights
    async analyzeItem(source, item) {
        try {
            // In a real app, this would make an API call to a language model
            // For demo purposes, we'll simulate a response
            return new Promise(resolve => {
                setTimeout(() => {
                    resolve(`## Analysis of ${item.name || `Item #${item._id}`}

This item from the "${source}" data source appears to have the following characteristics:

- ID: ${item._id}
${item.name ? `- Name: ${item.name}` : ''}
${item.desc || item.description ? `- Description: ${item.desc || item.description}` : ''}

### Key Insights
- This appears to be a ${source.replace('defs', '')} entity
- It has ${Object.keys(item).length} defined properties
- ${getRandomInsight(source, item)}

Would you like me to analyze any specific aspect of this item?`);
                }, 1000);
            });
        } catch (error) {
            console.error("Error analyzing item:", error);
            throw error;
        }
    },
    
    // Suggest strategies based on the data
    async suggestStrategies(source, item) {
        try {
            // In a real app, this would make an API call to a language model
            // For demo purposes, we'll simulate a response
            return new Promise(resolve => {
                setTimeout(() => {
                    resolve(`## Strategic Insights for ${item.name || `Item #${item._id}`}

Based on my analysis of this ${source.replace('defs', '')}, here are some key strategies:

1. ${getRandomStrategy(source, item)}
2. ${getRandomStrategy(source, item)}
3. ${getRandomStrategy(source, item)}

Would you like more specific recommendations for this item?`);
                }, 1000);
            });
        } catch (error) {
            console.error("Error suggesting strategies:", error);
            throw error;
        }
    }
};

// Helper function for random insights
function getRandomInsight(source, item) {
    const insights = [
        "This item appears to be particularly valuable based on its properties",
        "This item has relatively common attributes compared to others in the dataset",
        "This item has some unique properties that make it stand out",
        "This item seems to be part of a broader system or mechanic",
        "This item has connections to several other items in the dataset"
    ];
    
    return insights[Math.floor(Math.random() * insights.length)];
}

// Helper function for random strategies
function getRandomStrategy(source, item) {
    const strategies = {
        'spelldefs': [
            "This spell is most effective against enemies with low resistance",
            "This spell provides good value for its mana cost",
            "Consider using this spell in combination with debuff effects",
            "This spell works best in area-of-effect situations"
        ],
        'npcentitydefs': [
            "This NPC has valuable loot that can be farmed efficiently",
            "This NPC is a good target for experience farming",
            "This NPC can be approached with stealth for better results",
            "This NPC provides unique services that should be utilized"
        ],
        'questdefs': [
            "This quest provides excellent rewards for its difficulty",
            "Consider completing this quest early to unlock benefits",
            "The requirements for this quest should be prepared in advance",
            "This quest leads to further opportunities and should be prioritized"
        ],
        'default': [
            "This item has potential for optimization in your strategy",
            "Consider how this fits into your overall approach",
            "This element provides unique benefits worth exploring",
            "There are several ways to utilize this effectively"
        ]
    };
    
    const sourceStrategies = strategies[source] || strategies.default;
    return sourceStrategies[Math.floor(Math.random() * sourceStrategies.length)];
}

// Send a query to the AI assistant
async function sendToAI(query) {
    const messagesContainer = document.getElementById('chatMessages');
    
    // Add user message
    messagesContainer.innerHTML += `
        <div class="message user-message">${query}</div>
    `;
    
    // Add AI thinking message
    messagesContainer.innerHTML += `
        <div class="message ai-message ai-thinking">
            <div class="loading-dots">
                Thinking<span>.</span><span>.</span><span>.</span>
            </div>
        </div>
    `;
    
    // Scroll to bottom
    messagesContainer.scrollTop = messagesContainer.scrollHeight;
    
    try {
        // Get AI response
        const response = await aiAssistant.sendQuery(query);
        
        // Replace thinking message with response
        const thinkingMessage = messagesContainer.querySelector('.ai-thinking');
        if (thinkingMessage) {
            thinkingMessage.innerHTML = marked.parse(response);
            thinkingMessage.classList.remove('ai-thinking');
        }
        
        // Scroll to bottom again
        messagesContainer.scrollTop = messagesContainer.scrollHeight;
    } catch (error) {
        console.error("Error getting AI response:", error);
        
        // Replace thinking with error
        const thinkingMessage = messagesContainer.querySelector('.ai-thinking');
        if (thinkingMessage) {
            thinkingMessage.innerHTML = `
                <i class="bi bi-exclamation-triangle-fill text-danger"></i>
                Sorry, I encountered an error while processing your request.
            `;
            thinkingMessage.classList.remove('ai-thinking');
        }
    }
}

// Search data across all sources
function searchData(query) {
    // Implementation of search functionality
    // For now, just show a placeholder
    const container = document.getElementById('resultsContainer');
    container.innerHTML = `
        <div class="placeholder-message">
            <i class="bi bi-search"></i>
            <h3>Search Results for "${query}"</h3>
            <p>This functionality is not implemented yet.</p>
        </div>
    `;
}

// Save current query
function saveCurrentQuery() {
    // Implementation of saving the current query
    // For now, just show a notification
    showNotification("Query saved successfully", "success");
}

// Load a saved query
function loadSavedQuery(index) {
    // Implementation of loading a saved query
    // For now, just show a notification
    showNotification(`Loading saved query #${index}`, "info");
}

// Update the data sources list
function updateDataSourcesList() {
    const sources = document.querySelectorAll('#dataSources li');
    sources.forEach(source => {
        const sourceId = source.getAttribute('data-source');
        if (dataStore[sourceId]) {
            // Get the count of items
            let count = 0;
            if (Array.isArray(dataStore[sourceId])) {
                count = dataStore[sourceId].length;
            } else if (typeof dataStore[sourceId] === 'object' && dataStore[sourceId] !== null) {
                // Look for nested arrays
                for (const key in dataStore[sourceId]) {
                    if (Array.isArray(dataStore[sourceId][key])) {
                        count = dataStore[sourceId][key].length;
                        break;
                    }
                }
            }
            
            // Update the text with count
            if (count > 0) {
                source.textContent = `${source.textContent.split('(')[0]} (${count})`;
            }
        }
    });
}

// Show notification
function showNotification(message, type = 'info') {
    const container = document.querySelector('.notification-container') || createNotificationContainer();
    
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <i class="bi ${getNotificationIcon(type)}"></i>
            <span>${message}</span>
        </div>
        <button class="notification-close">
            <i class="bi bi-x"></i>
        </button>
    `;
    
    container.appendChild(notification);
    
    // Add close event
    notification.querySelector('.notification-close').addEventListener('click', () => {
        notification.classList.add('fade-out');
        setTimeout(() => {
            notification.remove();
        }, 300);
    });
    
    // Auto close after 5 seconds
    setTimeout(() => {
        if (notification.parentNode) {
            notification.classList.add('fade-out');
            setTimeout(() => {
                notification.remove();
            }, 300);
        }
    }, 5000);
}

// Create notification container if it doesn't exist
function createNotificationContainer() {
    const container = document.createElement('div');
    container.className = 'notification-container';
    document.body.appendChild(container);
    return container;
}

// Get notification icon based on type
function getNotificationIcon(type) {
    switch (type) {
        case 'success': return 'bi-check-circle-fill';
        case 'error': return 'bi-exclamation-triangle-fill';
        case 'warning': return 'bi-exclamation-circle-fill';
        default: return 'bi-info-circle-fill';
    }
}

// Make these functions available globally
window.showNotification = showNotification;
window.aiAssistant = aiAssistant;
window.showItemDetails = showItemDetails;

// Initialize the app when the document is loaded
document.addEventListener('DOMContentLoaded', initApp);