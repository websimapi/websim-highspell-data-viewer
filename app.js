// Import required libraries
import { marked } from 'marked';
import Chart from 'chart.js/auto';

// Data store for the application
const dataStore = {
    currentData: null,
    currentSource: null,
    currentView: 'table', // Default view
    // Store all loaded data by source
    specialcoordinatesdefs: null,
    pickpocketdefs: null,
    worldentitylootdefs: null,
    worldentities: null, 
    spelldefs: null,
    questdefs: null,
    npcentitydefs: null,
    npcloot: null,
    shopdefs: null,
    
    // Saved queries
    savedQueries: []
};

// AI Assistant module
const aiAssistant = {
    isOpen: false,
    conversationHistory: [],
    
    // Add message to conversation
    addMessage: function(role, content) {
        this.conversationHistory.push({ role, content });
        this.renderMessages();
    },
    
    // Render all messages in the chat
    renderMessages: function() {
        const chatContainer = document.getElementById('chatMessages');
        chatContainer.innerHTML = '';
        
        this.conversationHistory.forEach(message => {
            const messageDiv = document.createElement('div');
            messageDiv.className = `message ${message.role}-message`;
            messageDiv.innerHTML = marked.parse(message.content);
            chatContainer.appendChild(messageDiv);
        });
        
        // Scroll to bottom
        chatContainer.scrollTop = chatContainer.scrollHeight;
    },
    
    // Process user's query
    processQuery: async function(query) {
        this.addMessage('user', query);
        
        // Add loading indicator
        const chatContainer = document.getElementById('chatMessages');
        const loadingDiv = document.createElement('div');
        loadingDiv.className = 'message ai-message';
        loadingDiv.innerHTML = '<div class="loading-dots">Thinking<span>.</span><span>.</span><span>.</span></div>';
        chatContainer.appendChild(loadingDiv);
        chatContainer.scrollTop = chatContainer.scrollHeight;
        
        try {
            // Prepare system message based on current data context
            let systemMessage = "You are a helpful game data analysis assistant.";
            if (dataStore.currentSource) {
                systemMessage += ` The user is currently viewing data about ${dataStore.currentSource}.`;
            }
            
            const completion = await websim.chat.completions.create({
                messages: [
                    { role: "system", content: systemMessage },
                    ...this.conversationHistory.slice(-5) // Last 5 messages for context
                ],
            });
            
            // Remove loading indicator
            chatContainer.removeChild(loadingDiv);
            
            // Add AI response
            this.addMessage('ai', completion.content);
        } catch (error) {
            // Remove loading indicator
            chatContainer.removeChild(loadingDiv);
            
            // Add error message
            this.addMessage('ai', "Sorry, I encountered an error processing your request. Please try again.");
            console.error("AI Assistant error:", error);
        }
    },
    
    // Suggest strategies based on data
    suggestStrategies: async function(dataType, item) {
        try {
            let prompt = `Analyze this ${dataType} item and provide useful insights, strategies, and tips for players:\n\n`;
            prompt += `\`\`\`json\n${JSON.stringify(item, null, 2)}\n\`\`\`\n\n`;
            
            if (dataType === 'spelldefs') {
                prompt += "Consider efficiency, level requirements, materials needed, optimal usage scenarios, and any special requirements.";
            } else if (dataType === 'pickpocketdefs') {
                prompt += "Consider success rates, risk vs. reward, level requirements, and potential loot value.";
            } else if (dataType === 'worldentitylootdefs') {
                prompt += "Consider requirements, loot tables, respawn rates, and best farming strategies.";
            }
            
            const completion = await websim.chat.completions.create({
                messages: [
                    { 
                        role: "system", 
                        content: "You are a game strategy advisor providing concise, helpful insights about game items and mechanics." 
                    },
                    { role: "user", content: prompt }
                ],
            });
            
            return completion.content;
        } catch (error) {
            console.error("Error suggesting strategies:", error);
            throw new Error("Failed to generate insights. Please try again.");
        }
    }
};

// Notification system
const notificationSystem = {
    show: function(message, type = 'info', duration = 3000) {
        const container = document.querySelector('.notification-container') || createNotificationContainer();
        
        const notification = document.createElement('div');
        notification.className = `notification ${type}`;
        notification.innerHTML = `
            <div class="notification-content">
                <i class="bi ${this.getIconForType(type)}"></i>
                <span>${message}</span>
            </div>
            <button class="notification-close"><i class="bi bi-x"></i></button>
        `;
        
        container.appendChild(notification);
        
        // Setup close button
        notification.querySelector('.notification-close').addEventListener('click', () => {
            this.dismiss(notification);
        });
        
        // Auto dismiss after duration
        setTimeout(() => {
            this.dismiss(notification);
        }, duration);
    },
    
    dismiss: function(notification) {
        notification.classList.add('fade-out');
        setTimeout(() => {
            notification.remove();
        }, 300);
    },
    
    getIconForType: function(type) {
        switch (type) {
            case 'success': return 'bi-check-circle-fill';
            case 'error': return 'bi-exclamation-circle-fill';
            case 'warning': return 'bi-exclamation-triangle-fill';
            default: return 'bi-info-circle-fill';
        }
    }
};

// Create notification container if it doesn't exist
function createNotificationContainer() {
    const container = document.createElement('div');
    container.className = 'notification-container';
    document.body.appendChild(container);
    return container;
}

// Initialize the application
async function initApp() {
    // Load all data sources
    await loadAllData();
    
    // Setup event listeners
    setupEventListeners();
    
    // Hide loading indicator
    document.querySelector('.loading').style.display = 'none';
    
    // Show welcome message
    notificationSystem.show('Welcome to the Game Data Analytics AI!', 'info', 5000);
}

// Load all data sources
async function loadAllData() {
    try {
        // Load each data source
        await Promise.all([
            loadData('specialcoordinatesdefs'),
            loadData('pickpocketdefs'),
            loadData('worldentitylootdefs'),
            loadData('worldentities'),
            loadData('spelldefs'),
            loadData('questdefs'), 
            loadData('npcentitydefs'),
            loadData('npcloot'),
            loadData('shopdefs')
        ]);
        
        // Update data source counts in sidebar
        updateDataSourceCounts();
        
        // Load saved queries from local storage
        loadSavedQueries();
    } catch (error) {
        console.error("Error loading data:", error);
        notificationSystem.show('Failed to load some data sources. Please refresh the page.', 'error');
    }
}

// Load a specific data source
async function loadData(source) {
    try {
        // Fetch data from JSON file
        const response = await fetch(`${source}.json`);
        if (!response.ok) {
            throw new Error(`Failed to load ${source}`);
        }
        
        const data = await response.json();
        dataStore[source] = data;
        
        return data;
    } catch (error) {
        console.error(`Error loading ${source}:`, error);
        throw error;
    }
}

// Update the count of items in each data source
function updateDataSourceCounts() {
    const dataSourceElements = document.querySelectorAll('#dataSources li');
    
    dataSourceElements.forEach(el => {
        const source = el.getAttribute('data-source');
        const data = dataStore[source];
        
        if (data) {
            let count = 0;
            
            // Different data sources have different structures
            if (source === 'pickpocketdefs' && data.pickpocketing) {
                count = data.pickpocketing.length;
            } else if (source === 'specialcoordinatesdefs' && data.treasureMapCoordinates) {
                // Count total coordinates across all maps
                count = Object.values(data.treasureMapCoordinates)
                    .reduce((total, coords) => total + coords.length, 0);
            } else if (Array.isArray(data)) {
                count = data.length;
            } else if (typeof data === 'object') {
                count = Object.keys(data).length;
            }
            
            // Only show count if greater than 0
            if (count > 0) {
                el.textContent = `${el.textContent.split('(')[0]} (${count})`;
            }
        }
    });
}

// Load saved queries from local storage
function loadSavedQueries() {
    try {
        const savedQueries = localStorage.getItem('savedQueries');
        if (savedQueries) {
            dataStore.savedQueries = JSON.parse(savedQueries);
            renderSavedQueries();
        }
    } catch (error) {
        console.error("Error loading saved queries:", error);
    }
}

// Render saved queries in the sidebar
function renderSavedQueries() {
    const container = document.getElementById('savedQueries');
    container.innerHTML = '';
    
    if (dataStore.savedQueries.length === 0) {
        container.innerHTML = '<li class="text-muted">No saved queries</li>';
        return;
    }
    
    dataStore.savedQueries.forEach((query, index) => {
        const li = document.createElement('li');
        li.textContent = query.name;
        li.addEventListener('click', () => {
            executeQuery(query.query, query.source);
        });
        
        // Add delete button
        const deleteBtn = document.createElement('button');
        deleteBtn.className = 'btn btn-sm btn-link text-danger';
        deleteBtn.innerHTML = '<i class="bi bi-trash"></i>';
        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            deleteQuery(index);
        });
        
        li.appendChild(deleteBtn);
        container.appendChild(li);
    });
}

// Delete a saved query
function deleteQuery(index) {
    dataStore.savedQueries.splice(index, 1);
    localStorage.setItem('savedQueries', JSON.stringify(dataStore.savedQueries));
    renderSavedQueries();
    notificationSystem.show('Query deleted', 'info');
}

// Save the current query
function saveCurrentQuery() {
    const searchInput = document.getElementById('searchInput');
    if (!searchInput.value.trim()) {
        notificationSystem.show('Please enter a search query first', 'warning');
        return;
    }
    
    const queryName = prompt('Enter a name for this query:');
    if (!queryName) return;
    
    const query = {
        name: queryName,
        query: searchInput.value,
        source: dataStore.currentSource
    };
    
    dataStore.savedQueries.push(query);
    localStorage.setItem('savedQueries', JSON.stringify(dataStore.savedQueries));
    renderSavedQueries();
    notificationSystem.show('Query saved', 'success');
}

// Execute a saved query
function executeQuery(queryText, source) {
    // First select the source if specified
    if (source) {
        selectDataSource(source);
    }
    
    // Set the search input value
    const searchInput = document.getElementById('searchInput');
    searchInput.value = queryText;
    
    // Execute the search
    search(queryText);
}

// Setup all event listeners
function setupEventListeners() {
    // Toggle sidebar
    document.getElementById('toggleSidebar').addEventListener('click', () => {
        document.querySelector('.sidebar').classList.toggle('collapsed');
        document.querySelector('.main-content').classList.toggle('sidebar-collapsed');
    });
    
    // Data source selection
    document.querySelectorAll('#dataSources li').forEach(element => {
        element.addEventListener('click', () => {
            const source = element.getAttribute('data-source');
            selectDataSource(source);
        });
    });
    
    // View controls
    document.getElementById('tableView').addEventListener('click', () => changeView('table'));
    document.getElementById('cardView').addEventListener('click', () => changeView('card'));
    document.getElementById('chartView').addEventListener('click', () => changeView('chart'));
    document.getElementById('mapView').addEventListener('click', () => changeView('map'));
    
    // AI Assistant toggle
    document.getElementById('toggleAIAssistant').addEventListener('click', toggleAIAssistant);
    document.getElementById('closeAssistant').addEventListener('click', toggleAIAssistant);
    
    // AI Assistant input
    document.getElementById('assistantInput').addEventListener('keydown', function(e) {
        if (e.key === 'Enter') {
            sendToAI();
        }
    });
    document.getElementById('sendToAI').addEventListener('click', sendToAI);
    
    // Search functionality
    document.getElementById('searchInput').addEventListener('keydown', function(e) {
        if (e.key === 'Enter') {
            search(this.value);
        }
    });
    document.getElementById('searchButton').addEventListener('click', function() {
        const query = document.getElementById('searchInput').value;
        search(query);
    });
    
    // Save query
    document.getElementById('saveCurrentQuery').addEventListener('click', saveCurrentQuery);
}

// Select a data source
function selectDataSource(source) {
    // Highlight selected source in sidebar
    document.querySelectorAll('#dataSources li').forEach(el => {
        el.classList.remove('active');
        if (el.getAttribute('data-source') === source) {
            el.classList.add('active');
        }
    });
    
    // Set current source and data
    dataStore.currentSource = source;
    dataStore.currentData = dataStore[source];
    
    // Special handling for map view
    if (source === 'specialcoordinatesdefs') {
        document.getElementById('mapView').style.display = 'inline-block';
        if (dataStore.currentView !== 'map') {
            changeView('map');
        }
    } else {
        document.getElementById('mapView').style.display = 'none';
        if (dataStore.currentView === 'map') {
            changeView('table');
        }
    }
    
    // Render the data
    renderData();
    
    // Clear search input
    document.getElementById('searchInput').value = '';
    
    // Close details panel if open
    document.getElementById('dataDetails').classList.remove('open');
}

// Change the current view
function changeView(view) {
    // Update active view button
    document.querySelectorAll('.view-controls button').forEach(btn => {
        btn.classList.remove('active');
    });
    document.getElementById(`${view}View`).classList.add('active');
    
    // Set current view
    dataStore.currentView = view;
    
    // Render data with new view
    renderData();
}

// Toggle AI Assistant panel
function toggleAIAssistant() {
    const aiPanel = document.getElementById('aiAssistant');
    aiAssistant.isOpen = !aiAssistant.isOpen;
    
    if (aiAssistant.isOpen) {
        aiPanel.classList.add('open');
        document.getElementById('assistantInput').focus();
        
        // Add welcome message if conversation is empty
        if (aiAssistant.conversationHistory.length === 0) {
            aiAssistant.addMessage('ai', "Hello! I'm your Game Data Analysis Assistant. How can I help you today?");
        }
    } else {
        aiPanel.classList.remove('open');
    }
}

// Send message to AI Assistant
function sendToAI() {
    const input = document.getElementById('assistantInput');
    const message = input.value.trim();
    
    if (!message) return;
    
    // Process the message
    aiAssistant.processQuery(message);
    
    // Clear input
    input.value = '';
    input.focus();
}

// Search functionality
function search(query) {
    if (!query.trim() || !dataStore.currentData) return;
    
    try {
        let searchResults;
        
        // Different handling based on data structure
        if (dataStore.currentSource === 'pickpocketdefs' && dataStore.currentData.pickpocketing) {
            searchResults = searchPickpocketData(query);
        } else if (dataStore.currentSource === 'specialcoordinatesdefs') {
            searchResults = searchCoordinatesData(query);
        } else if (Array.isArray(dataStore.currentData)) {
            searchResults = searchArrayData(query);
        } else {
            searchResults = searchObjectData(query);
        }
        
        // Update the data view with results
        if (searchResults && (Array.isArray(searchResults) ? searchResults.length > 0 : Object.keys(searchResults).length > 0)) {
            dataStore.currentData = searchResults;
            renderData();
            notificationSystem.show(`Found ${Array.isArray(searchResults) ? searchResults.length : Object.keys(searchResults).length} results`, 'success');
        } else {
            notificationSystem.show('No results found', 'warning');
        }
    } catch (error) {
        console.error("Search error:", error);
        notificationSystem.show('Error performing search', 'error');
    }
}

// Search pickpocket data
function searchPickpocketData(query) {
    const lowercaseQuery = query.toLowerCase();
    return {
        pickpocketing: dataStore.currentData.pickpocketing.filter(item => {
            // Search in description
            if (item.desc && item.desc.toLowerCase().includes(lowercaseQuery)) return true;
            
            // Search in loot items
            if (item.loot && item.loot.some(loot => loot.name && loot.name.toLowerCase().includes(lowercaseQuery))) return true;
            
            // Search in base loot
            if (item.baseLoot && item.baseLoot.some(loot => loot.name && loot.name.toLowerCase().includes(lowercaseQuery))) return true;
            
            return false;
        })
    };
}

// Search coordinates data
function searchCoordinatesData(query) {
    const result = {};
    const maps = dataStore.currentData.treasureMapCoordinates;
    
    // Try to parse as number for coordinate search
    const numQuery = parseFloat(query);
    
    if (!isNaN(numQuery)) {
        // Search for coordinates near the query value
        Object.entries(maps).forEach(([mapName, coordinates]) => {
            const filteredCoords = coordinates.filter(coord => {
                const distance = Math.sqrt(
                    Math.pow(coord.x - numQuery, 2) + 
                    Math.pow(coord.y - numQuery, 2)
                );
                return distance < 50; // Within 50 units
            });
            
            if (filteredCoords.length > 0) {
                if (!result.treasureMapCoordinates) result.treasureMapCoordinates = {};
                result.treasureMapCoordinates[mapName] = filteredCoords;
            }
        });
    } else {
        // Search by map name
        const lowercaseQuery = query.toLowerCase();
        Object.entries(maps).forEach(([mapName, coordinates]) => {
            if (mapName.toLowerCase().includes(lowercaseQuery)) {
                if (!result.treasureMapCoordinates) result.treasureMapCoordinates = {};
                result.treasureMapCoordinates[mapName] = coordinates;
            }
        });
    }
    
    return result;
}

// Search array data
function searchArrayData(query) {
    const lowercaseQuery = query.toLowerCase();
    
    return dataStore.currentData.filter(item => {
        // Convert item to string for simple search
        const itemString = JSON.stringify(item).toLowerCase();
        return itemString.includes(lowercaseQuery);
    });
}

// Search object data
function searchObjectData(query) {
    const lowercaseQuery = query.toLowerCase();
    const result = {};
    
    Object.entries(dataStore.currentData).forEach(([key, value]) => {
        const valueString = JSON.stringify(value).toLowerCase();
        const keyString = key.toLowerCase();
        
        if (valueString.includes(lowercaseQuery) || keyString.includes(lowercaseQuery)) {
            result[key] = value;
        }
    });
    
    return result;
}

// Render the current data
function renderData() {
    const resultsContainer = document.getElementById('resultsContainer');
    resultsContainer.innerHTML = '';
    
    if (!dataStore.currentData) {
        resultsContainer.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-database-x"></i>
                <h3>No data selected</h3>
                <p>Please select a data source from the sidebar.</p>
            </div>
        `;
        return;
    }
    
    const data = dataStore.currentData;
    
    // Special handling for specific data sources
    if (dataStore.currentSource === 'pickpocketdefs' && data.pickpocketing) {
        renderPickpocketView(data.pickpocketing, resultsContainer);
        return;
    }
    
    if (dataStore.currentSource === 'worldentitylootdefs') {
        renderWorldEntityLootView(data, resultsContainer);
        return;
    }
    
    if (dataStore.currentSource === 'spelldefs') {
        if (dataStore.currentView === 'chart') {
            resultsContainer.innerHTML = `
                <h3>Spell Progression Chart</h3>
                <p>This chart shows the level requirements and maximum damage for combat spells.</p>
                <div class="chart-container" style="height: 500px;">
                    <!-- Chart will be inserted here -->
                </div>
            `;
            
            const chartContainer = resultsContainer.querySelector('.chart-container');
            generateSpellProgressChart(chartContainer);
            return;
        }
        
        renderSpellsView(data, resultsContainer);
        return;
    }
    
    if (dataStore.currentSource === 'specialcoordinatesdefs' && dataStore.currentView === 'map') {
        renderMapView(data, resultsContainer);
        return;
    }
    
    // For other data types, use the standard views
    switch (dataStore.currentView) {
        case 'table':
            renderTableView(data, resultsContainer);
            break;
        case 'card':
            renderCardView(data, resultsContainer);
            break;
        case 'chart':
            renderChartView(data, resultsContainer);
            break;
    }
}

// Render table view
function renderTableView(data, container) {
    if (Array.isArray(data)) {
        renderArrayTable(data, container);
    } else {
        renderObjectTable(data, container);
    }
}

// Render array as table
function renderArrayTable(data, container) {
    if (data.length === 0) {
        container.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-table"></i>
                <h3>No data available</h3>
                <p>This data source is empty.</p>
            </div>
        `;
        return;
    }
    
    // Get all possible keys from all objects
    const allKeys = new Set();
    data.forEach(item => {
        Object.keys(item).forEach(key => allKeys.add(key));
    });
    
    // Create table
    const table = document.createElement('table');
    table.className = 'data-table';
    
    // Create header
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    
    allKeys.forEach(key => {
        const th = document.createElement('th');
        th.textContent = key;
        headerRow.appendChild(th);
    });
    
    thead.appendChild(headerRow);
    table.appendChild(thead);
    
    // Create body
    const tbody = document.createElement('tbody');
    
    data.forEach(item => {
        const row = document.createElement('tr');
        
        allKeys.forEach(key => {
            const cell = document.createElement('td');
            let value = item[key];
            
            // Format value based on type
            if (value === null || value === undefined) {
                cell.textContent = '-';
            } else if (typeof value === 'object') {
                if (Array.isArray(value)) {
                    cell.textContent = `[Array: ${value.length}]`;
                } else {
                    cell.textContent = '{Object}';
                }
            } else {
                cell.textContent = value.toString();
            }
            
            row.appendChild(cell);
        });
        
        // Add click event to show details
        row.addEventListener('click', () => {
            showItemDetails(item);
        });
        
        tbody.appendChild(row);
    });
    
    table.appendChild(tbody);
    container.appendChild(table);
}

// Render object as table
function renderObjectTable(data, container) {
    if (Object.keys(data).length === 0) {
        container.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-table"></i>
                <h3>No data available</h3>
                <p>This data source is empty.</p>
            </div>
        `;
        return;
    }
    
    // Create table
    const table = document.createElement('table');
    table.className = 'data-table';
    
    // Create header
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    
    const keyHeader = document.createElement('th');
    keyHeader.textContent = 'Key';
    headerRow.appendChild(keyHeader);
    
    const valueHeader = document.createElement('th');
    valueHeader.textContent = 'Value';
    headerRow.appendChild(valueHeader);
    
    thead.appendChild(headerRow);
    table.appendChild(thead);
    
    // Create body
    const tbody = document.createElement('tbody');
    
    Object.entries(data).forEach(([key, value]) => {
        const row = document.createElement('tr');
        
        const keyCell = document.createElement('td');
        keyCell.textContent = key;
        row.appendChild(keyCell);
        
        const valueCell = document.createElement('td');
        
        // Format value based on type
        if (value === null || value === undefined) {
            valueCell.textContent = '-';
        } else if (typeof value === 'object') {
            if (Array.isArray(value)) {
                valueCell.textContent = `[Array: ${value.length}]`;
            } else {
                valueCell.textContent = JSON.stringify(value);
            }
        } else {
            valueCell.textContent = value.toString();
        }
        
        row.appendChild(valueCell);
        
        // Add click event to show details
        row.addEventListener('click', () => {
            showItemDetails({ key, value });
        });
        
        tbody.appendChild(row);
    });
    
    table.appendChild(tbody);
    container.appendChild(table);
}

// Render card view
function renderCardView(data, container) {
    const cardContainer = document.createElement('div');
    cardContainer.className = 'card-view';
    
    if (Array.isArray(data)) {
        if (data.length === 0) {
            container.innerHTML = `
                <div class="placeholder-message">
                    <i class="bi bi-grid-3x3-gap"></i>
                    <h3>No data available</h3>
                    <p>This data source is empty.</p>
                </div>
            `;
            return;
        }
        
        data.forEach(item => {
            const card = createDataCard(item);
            cardContainer.appendChild(card);
        });
    } else {
        if (Object.keys(data).length === 0) {
            container.innerHTML = `
                <div class="placeholder-message">
                    <i class="bi bi-grid-3x3-gap"></i>
                    <h3>No data available</h3>
                    <p>This data source is empty.</p>
                </div>
            `;
            return;
        }
        
        Object.entries(data).forEach(([key, value]) => {
            const card = createDataCard({ key, value });
            cardContainer.appendChild(card);
        });
    }
    
    container.appendChild(cardContainer);
}

// Create a data card for an item
function createDataCard(item) {
    const card = document.createElement('div');
    card.className = 'data-card';
    
    // Determine card title
    let title;
    if (item.name) {
        title = item.name;
    } else if (item.desc) {
        title = item.desc;
    } else if (item._id !== undefined) {
        title = `Item #${item._id}`;
    } else if (item.key) {
        title = item.key;
    } else {
        title = 'Item';
    }
    
    card.innerHTML = `<h4>${title}</h4>`;
    
    // Add properties to card
    const propertiesDiv = document.createElement('div');
    propertiesDiv.className = 'properties';
    
    // Determine which properties to display
    const properties = {};
    if (item.key && item.value !== undefined) {
        properties['Value'] = formatCardValue(item.value);
    } else {
        // Get the first few properties or all if few
        const keys = Object.keys(item).filter(key => {
            // Filter out common title keys already used in the header
            return key !== 'name' && key !== 'desc' && key !== '_id';
        });
        
        // Limit to first 5 properties to avoid overly large cards
        const displayKeys = keys.slice(0, 5);
        
        displayKeys.forEach(key => {
            properties[key] = formatCardValue(item[key]);
        });
        
        // Add ellipsis if there are more properties
        if (keys.length > 5) {
            properties['...'] = `+ ${keys.length - 5} more properties`;
        }
    }
    
    // Add properties to card
    Object.entries(properties).forEach(([key, value]) => {
        const propertyDiv = document.createElement('div');
        propertyDiv.className = 'data-property';
        propertyDiv.innerHTML = `
            <div class="property-name">${key}:</div>
            <div class="property-value">${value}</div>
        `;
        propertiesDiv.appendChild(propertyDiv);
    });
    
    card.appendChild(propertiesDiv);
    
    // Add click event to show details
    card.addEventListener('click', () => {
        showItemDetails(item);
    });
    
    return card;
}

// Format a value for display in a card
function formatCardValue(value) {
    if (value === null || value === undefined) {
        return '-';
    } else if (typeof value === 'object') {
        if (Array.isArray(value)) {
            return `[Array: ${value.length}]`;
        } else {
            return '{Object}';
        }
    } else {
        return value.toString();
    }
}

// Render chart view
function renderChartView(data, container) {
    container.innerHTML = `
        <div class="placeholder-message">
            <i class="bi bi-bar-chart"></i>
            <h3>Chart view</h3>
            <p>Coming soon for this data type.</p>
        </div>
    `;
}

// Render map view for coordinates
function renderMapView(data, container) {
    if (!data.treasureMapCoordinates || Object.keys(data.treasureMapCoordinates).length === 0) {
        container.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-map"></i>
                <h3>No coordinates available</h3>
                <p>This data source does not contain map coordinates.</p>
            </div>
        `;
        return;
    }
    
    // Create map interface
    const mapInterface = document.createElement('div');
    mapInterface.className = 'map-interface';
    
    // Create map controls
    const mapControls = document.createElement('div');
    mapControls.className = 'map-controls';
    
    // Map selector
    const mapSelector = document.createElement('div');
    mapSelector.className = 'map-selector';
    
    const mapLabel = document.createElement('label');
    mapLabel.textContent = 'Select Map:';
    mapLabel.setAttribute('for', 'mapSelect');
    
    const mapSelect = document.createElement('select');
    mapSelect.className = 'form-select form-select-sm';
    mapSelect.id = 'mapSelect';
    
    // Add options for each map
    Object.keys(data.treasureMapCoordinates).forEach(mapName => {
        const option = document.createElement('option');
        option.value = mapName;
        option.textContent = mapName;
        mapSelect.appendChild(option);
    });
    
    mapSelector.appendChild(mapLabel);
    mapSelector.appendChild(mapSelect);
    
    // Zoom controls
    const zoomControls = document.createElement('div');
    zoomControls.className = 'zoom-controls';
    
    const zoomInBtn = document.createElement('button');
    zoomInBtn.className = 'btn btn-sm btn-outline-light';
    zoomInBtn.innerHTML = '<i class="bi bi-zoom-in"></i>';
    zoomInBtn.id = 'zoomIn';
    
    const zoomOutBtn = document.createElement('button');
    zoomOutBtn.className = 'btn btn-sm btn-outline-light';
    zoomOutBtn.innerHTML = '<i class="bi bi-zoom-out"></i>';
    zoomOutBtn.id = 'zoomOut';
    
    const resetViewBtn = document.createElement('button');
    resetViewBtn.className = 'btn btn-sm btn-outline-light';
    resetViewBtn.innerHTML = '<i class="bi bi-arrows-fullscreen"></i>';
    resetViewBtn.id = 'resetView';
    
    zoomControls.appendChild(zoomInBtn);
    zoomControls.appendChild(zoomOutBtn);
    zoomControls.appendChild(resetViewBtn);
    
    // Legend
    const legend = document.createElement('div');
    legend.className = 'legend';
    
    const level0Item = document.createElement('div');
    level0Item.className = 'legend-item';
    level0Item.innerHTML = `
        <div class="legend-marker level-0"></div>
        <span>Level 0</span>
    `;
    
    const level1Item = document.createElement('div');
    level1Item.className = 'legend-item';
    level1Item.innerHTML = `
        <div class="legend-marker level-1"></div>
        <span>Level 1</span>
    `;
    
    legend.appendChild(level0Item);
    legend.appendChild(level1Item);
    
    // Add all controls to the interface
    mapControls.appendChild(mapSelector);
    mapControls.appendChild(zoomControls);
    mapControls.appendChild(legend);
    
    // Create map container
    const mapContainer = document.createElement('div');
    mapContainer.className = 'map-container';
    mapContainer.innerHTML = '<canvas id="mapCanvas"></canvas>';
    
    // Create info panel
    const mapInfoPanel = document.createElement('div');
    mapInfoPanel.className = 'map-info-panel';
    mapInfoPanel.innerHTML = `
        <h4>Map Information</h4>
        <div id="coordStats" class="coord-stats">
            <div class="coord-detail">Total Points: <span id="totalCoords">0</span></div>
            <div class="coord-detail">Level 0 Points: <span id="level0Coords">0</span></div>
            <div class="coord-detail">Level 1 Points: <span id="level1Coords">0</span></div>
        </div>
        <div id="coordInfo" class="coord-info"></div>
    `;
    
    // Assemble the interface
    mapInterface.appendChild(mapControls);
    mapInterface.appendChild(mapContainer);
    mapInterface.appendChild(mapInfoPanel);
    
    // Add to container
    container.appendChild(mapInterface);
    
    // Initialize the map
    initMap(data.treasureMapCoordinates);
}

// Initialize the map canvas and controls
function initMap(mapData) {
    const canvas = document.getElementById('mapCanvas');
    const ctx = canvas.getContext('2d');
    
    // Set canvas size to match container
    const resizeCanvas = () => {
        const container = canvas.parentElement;
        canvas.width = container.clientWidth;
        canvas.height = container.clientHeight;
    };
    
    resizeCanvas();
    window.addEventListener('resize', resizeCanvas);
    
    // Map state
    const mapState = {
        currentMap: Object.keys(mapData)[0],
        scale: 1,
        offsetX: 0,
        offsetY: 0,
        dragStart: null,
        selectedCoord: null
    };
    
    // Update coordinate statistics
    function updateCoordStats() {
        const coords = mapData[mapState.currentMap];
        const totalCoords = coords.length;
        const level0Coords = coords.filter(c => c.level === 0).length;
        const level1Coords = coords.filter(c => c.level === 1).length;
        
        document.getElementById('totalCoords').textContent = totalCoords;
        document.getElementById('level0Coords').textContent = level0Coords;
        document.getElementById('level1Coords').textContent = level1Coords;
    }
    
    // Draw the map
    function drawMap() {
        const coords = mapData[mapState.currentMap];
        
        // Clear canvas
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        
        // Draw grid
        drawGrid();
        
        // Draw axes
        drawAxes();
        
        // Draw coordinates
        coords.forEach((coord, index) => {
            const x = canvas.width / 2 + (coord.x + mapState.offsetX) * mapState.scale;
            const y = canvas.height / 2 - (coord.y + mapState.offsetY) * mapState.scale;
            
            // Determine color based on level
            ctx.fillStyle = coord.level === 0 ? '#f39c12' : '#3498db';
            
            // Draw point
            ctx.beginPath();
            ctx.arc(x, y, 6, 0, Math.PI * 2);
            ctx.fill();
            
            // Draw index
            ctx.fillStyle = '#fff';
            ctx.font = '10px Arial';
            ctx.fillText(index + 1, x + 8, y + 4);
            
            // Highlight selected coordinate
            if (mapState.selectedCoord === index) {
                ctx.strokeStyle = '#e74c3c';
                ctx.lineWidth = 2;
                ctx.beginPath();
                ctx.arc(x, y, 9, 0, Math.PI * 2);
                ctx.stroke();
            }
        });
    }
    
    // Draw grid
    function drawGrid() {
        const gridSize = 50 * mapState.scale;
        const offsetX = mapState.offsetX * mapState.scale;
        const offsetY = mapState.offsetY * mapState.scale;
        
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
        ctx.lineWidth = 1;
        
        // Calculate grid starting positions
        const startX = (canvas.width / 2 + offsetX) % gridSize;
        const startY = (canvas.height / 2 + offsetY) % gridSize;
        
        // Draw vertical lines
        for (let x = startX; x < canvas.width; x += gridSize) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, canvas.height);
            ctx.stroke();
        }
        
        // Draw horizontal lines
        for (let y = startY; y < canvas.height; y += gridSize) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(canvas.width, y);
            ctx.stroke();
        }
    }
    
    // Draw axes
    function drawAxes() {
        const centerX = canvas.width / 2 + mapState.offsetX * mapState.scale;
        const centerY = canvas.height / 2 - mapState.offsetY * mapState.scale;
        
        ctx.strokeStyle = 'rgba(255, 255, 255, 0.3)';
        ctx.lineWidth = 2;
        
        // X axis
        ctx.beginPath();
        ctx.moveTo(0, centerY);
        ctx.lineTo(canvas.width, centerY);
        ctx.stroke();
        
        // Y axis
        ctx.beginPath();
        ctx.moveTo(centerX, 0);
        ctx.lineTo(centerX, canvas.height);
        ctx.stroke();
        
        // Origin marker
        ctx.fillStyle = 'rgba(255, 255, 255, 0.7)';
        ctx.beginPath();
        ctx.arc(centerX, centerY, 4, 0, Math.PI * 2);
        ctx.fill();
        
        // Origin label
        ctx.font = '12px Arial';
        ctx.fillText('(0,0)', centerX + 8, centerY - 8);
    }
    
    // Find coordinate near a point
    function findCoordNearPoint(x, y) {
        const coords = mapData[mapState.currentMap];
        
        for (let i = 0; i < coords.length; i++) {
            const coord = coords[i];
            const coordX = canvas.width / 2 + (coord.x + mapState.offsetX) * mapState.scale;
            const coordY = canvas.height / 2 - (coord.y + mapState.offsetY) * mapState.scale;
            
            const distance = Math.sqrt(Math.pow(coordX - x, 2) + Math.pow(coordY - y, 2));
            
            if (distance <= 10) {
                return i;
            }
        }
        
        return null;
    }
    
    // Show coordinate info
    function showCoordInfo(index) {
        const coord = mapData[mapState.currentMap][index];
        const infoPanel = document.getElementById('coordInfo');
        
        infoPanel.innerHTML = `
            <h5>Coordinate #${index + 1}</h5>
            <p>X: ${coord.x}</p>
            <p>Y: ${coord.y}</p>
            <p>Level: ${coord.level}</p>
            <p>Map: ${mapState.currentMap}</p>
        `;
    }
    
    // Clear coordinate info
    function clearCoordInfo() {
        document.getElementById('coordInfo').innerHTML = '';
    }
    
    // Event handlers
    
    // Map selection
    document.getElementById('mapSelect').addEventListener('change', function() {
        mapState.currentMap = this.value;
        mapState.selectedCoord = null;
        clearCoordInfo();
        updateCoordStats();
        drawMap();
    });
    
    // Zoom controls
    document.getElementById('zoomIn').addEventListener('click', function() {
        mapState.scale *= 1.2;
        drawMap();
    });
    
    document.getElementById('zoomOut').addEventListener('click', function() {
        mapState.scale /= 1.2;
        drawMap();
    });
    
    document.getElementById('resetView').addEventListener('click', function() {
        mapState.scale = 1;
        mapState.offsetX = 0;
        mapState.offsetY = 0;
        mapState.selectedCoord = null;
        clearCoordInfo();
        drawMap();
    });
    
    // Mouse events for dragging and selecting
    canvas.addEventListener('mousedown', function(e) {
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        // Check if clicked on a coordinate
        const coordIndex = findCoordNearPoint(x, y);
        
        if (coordIndex !== null) {
            mapState.selectedCoord = coordIndex;
            showCoordInfo(coordIndex);
            drawMap();
        } else {
            // Start dragging
            mapState.dragStart = { x, y };
        }
    });
    
    canvas.addEventListener('mousemove', function(e) {
        if (!mapState.dragStart) return;
        
        const rect = canvas.getBoundingClientRect();
        const x = e.clientX - rect.left;
        const y = e.clientY - rect.top;
        
        mapState.offsetX += (x - mapState.dragStart.x) / mapState.scale;
        mapState.offsetY -= (y - mapState.dragStart.y) / mapState.scale;
        
        mapState.dragStart = { x, y };
        drawMap();
    });
    
    canvas.addEventListener('mouseup', function() {
        mapState.dragStart = null;
    });
    
    canvas.addEventListener('mouseleave', function() {
        mapState.dragStart = null;
    });
    
    // Mouse wheel for zooming
    canvas.addEventListener('wheel', function(e) {
        e.preventDefault();
        
        const delta = e.deltaY > 0 ? 0.9 : 1.1;
        mapState.scale *= delta;
        
        drawMap();
    });
    
    // Initial drawing
    updateCoordStats();
    drawMap();
}

// Show details for an item
function showItemDetails(item) {
    const detailsPanel = document.getElementById('dataDetails');
    detailsPanel.classList.add('open');
    
    let detailsHTML = `
        <div class="details-header">
            <h3>Item Details</h3>
            <button id="closeDetails" class="btn btn-sm btn-outline-secondary">
                <i class="bi bi-x-lg"></i>
            </button>
        </div>
        <div class="details-content">
    `;
    
    if (item.key && item.value !== undefined) {
        // Object entry format
        detailsHTML += `
            <div class="detail-item">
                <div class="detail-label">key</div>
                <div class="detail-value">${item.key}</div>
            </div>
            <div class="detail-item">
                <div class="detail-label">value</div>
                <div class="detail-value">${formatDetailValue(item.value)}</div>
            </div>
        `;
    } else {
        // Regular object format
        Object.entries(item).forEach(([key, value]) => {
            detailsHTML += `
                <div class="detail-item">
                    <div class="detail-label">${key}</div>
                    <div class="detail-value">${formatDetailValue(value)}</div>
                </div>
            `;
        });
    }
    
    detailsHTML += `
        </div>
        <div class="details-actions">
            <button id="analyzeItem" class="btn btn-primary">
                <i class="bi bi-robot"></i> Analyze with AI
            </button>
        </div>
    `;
    
    detailsPanel.innerHTML = detailsHTML;
    
    // Setup close button
    document.getElementById('closeDetails').addEventListener('click', () => {
        detailsPanel.classList.remove('open');
    });
    
    // Setup analyze button
    document.getElementById('analyzeItem').addEventListener('click', async () => {
        const analyzeBtn = document.getElementById('analyzeItem');
        analyzeBtn.disabled = true;
        analyzeBtn.innerHTML = `<i class="bi bi-hourglass-split"></i> Analyzing...`;
        
        try {
            const insights = await aiAssistant.suggestStrategies(dataStore.currentSource, item);
            
            // Add insights to the details panel
            const insightsSection = document.createElement('div');
            insightsSection.className = 'ai-insights mt-3';
            insightsSection.innerHTML = `
                <h4><i class="bi bi-lightbulb"></i> AI Insights</h4>
                <div class="insights-content">${marked.parse(insights)}</div>
            `;
            
            // Add insights to panel
            document.querySelector('.details-content').appendChild(insightsSection);
            
            // Hide the button
            document.querySelector('.details-actions').style.display = 'none';
        } catch (error) {
            console.error("Error analyzing item:", error);
            analyzeBtn.innerHTML = `<i class="bi bi-exclamation-triangle"></i> Error analyzing`;
            
            setTimeout(() => {
                analyzeBtn.disabled = false;
                analyzeBtn.innerHTML = `<i class="bi bi-robot"></i> Analyze with AI`;
            }, 2000);
        }
    });
}

// Format a value for the details panel
function formatDetailValue(value) {
    if (value === null || value === undefined) {
        return '<span class="text-muted">-</span>';
    } else if (typeof value === 'object') {
        if (Array.isArray(value)) {
            if (value.length === 0) {
                return '<span class="text-muted">[]</span>';
            }
            
            let html = '<div class="array-detail">';
            
            value.forEach((item, index) => {
                html += `
                    <div class="array-item">
                        <div class="array-index">${index}:</div>
                        <div class="array-value">${typeof item === 'object' ? formatObjectInDetail(item) : item}</div>
                    </div>
                `;
            });
            
            html += '</div>';
            return html;
        } else {
            return formatObjectInDetail(value);
        }
    } else {
        return value.toString();
    }
}

// Format an object for the details panel
function formatObjectInDetail(obj) {
    if (!obj) return '<span class="text-muted">{}</span>';
    
    let html = '<div class="object-detail">';
    
    Object.entries(obj).forEach(([key, value]) => {
        html += `
            <div class="object-property">
                <div class="property-key">${key}:</div>
                <div class="property-value">${typeof value === 'object' ? (value === null ? 'null' : (Array.isArray(value) ? `[Array: ${value.length}]` : '{Object}')) : value}</div>
            </div>
        `;
    });
    
    html += '</div>';
    return html;
}

// Render pickpocket view
function renderPickpocketView(data, container) {
    // Check if data is in the correct structure
    const pickpocketData = Array.isArray(data) ? data : data.pickpocketing;
    
    if (!pickpocketData || pickpocketData.length === 0) {
        container.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-person-x"></i>
                <h3>No pickpocket data available</h3>
                <p>This data source does not contain pickpocket definitions.</p>
            </div>
        `;
        return;
    }
    
    // Create filter options
    const filtersHTML = `
        <div class="filter-options">
            <div class="filter-group">
                <span class="filter-label">Min. Crime Level:</span>
                <select id="minCrimeLevel" class="form-select form-select-sm">
                    <option value="0">All Levels</option>
                    <option value="1">Level 1+</option>
                    <option value="10">Level 10+</option>
                    <option value="30">Level 30+</option>
                    <option value="50">Level 50+</option>
                    <option value="70">Level 70+</option>
                </select>
            </div>
            <div class="filter-group">
                <span class="filter-label">Sort by:</span>
                <select id="sortPockets" class="form-select form-select-sm">
                    <option value="level">Required Level (Low to High)</option>
                    <option value="level-desc">Required Level (High to Low)</option>
                    <option value="xp">XP (Low to High)</option>
                    <option value="xp-desc">XP (High to Low)</option>
                    <option value="success">Success Rate (Low to High)</option>
                    <option value="success-desc">Success Rate (High to Low)</option>
                </select>
            </div>
            <div class="filter-group">
                <span class="filter-label">Show only with specific loot:</span>
                <input type="text" id="lootFilter" class="form-control form-control-sm" placeholder="e.g. 'scroll'">
            </div>
            <button id="applyFilters" class="btn btn-sm btn-primary">Apply</button>
            <button id="resetFilters" class="btn btn-sm btn-outline-secondary">Reset</button>
        </div>
    `;
    
    container.innerHTML = filtersHTML;
    
    // Create container for pickpocket cards
    const pickpocketContainer = document.createElement('div');
    pickpocketContainer.className = 'pickpocket-view';
    container.appendChild(pickpocketContainer);
    
    // Render all pickpocket items
    renderPickpocketItems(pickpocketData, pickpocketContainer);
    
    // Setup filter events
    document.getElementById('applyFilters').addEventListener('click', () => {
        applyPickpocketFilters(pickpocketData, pickpocketContainer);
    });
    
    document.getElementById('resetFilters').addEventListener('click', () => {
        document.getElementById('minCrimeLevel').value = '0';
        document.getElementById('sortPockets').value = 'level';
        document.getElementById('lootFilter').value = '';
        renderPickpocketItems(pickpocketData, pickpocketContainer);
    });
}

// Render pickpocket items
function renderPickpocketItems(data, container) {
    container.innerHTML = '';
    
    data.forEach(pocket => {
        // Get required level from requirements
        let requiredLevel = 0;
        if (pocket.requirements && pocket.requirements.length > 0) {
            const crimeReq = pocket.requirements.find(req => req.skill === 'crime');
            if (crimeReq) {
                requiredLevel = crimeReq.level;
            }
        }
        
        // Determine difficulty class based on required level and success probability
        let difficultyClass = 'difficulty-easy';
        if (requiredLevel >= 50 || pocket.baseProbabilityOfSuccess < 0.4) {
            difficultyClass = 'difficulty-hard';
        } else if (requiredLevel >= 20 || pocket.baseProbabilityOfSuccess < 0.5) {
            difficultyClass = 'difficulty-medium';
        }
        
        // Create card
        const card = document.createElement('div');
        card.className = `pickpocket-card ${difficultyClass}`;
        
        // Card header
        card.innerHTML = `
            <div class="pickpocket-header">
                <div class="pickpocket-title">
                    <h4>${pocket.desc}</h4>
                    <div class="pickpocket-level">Crime ${requiredLevel}+</div>
                </div>
                <div class="pickpocket-xp">${pocket.xp} XP</div>
            </div>
        `;
        
        // Card details
        const detailsDiv = document.createElement('div');
        detailsDiv.className = 'pickpocket-details';
        
        // Add stats
        const statsDiv = document.createElement('div');
        statsDiv.className = 'pickpocket-stats';
        
        statsDiv.innerHTML = `
            <div class="stat-item">
                <div class="stat-label">Base Success Rate</div>
                <div class="stat-value">${Math.round(pocket.baseProbabilityOfSuccess * 100)}%</div>
                <div class="probability-bar">
                    <div class="probability-fill" style="width: ${pocket.baseProbabilityOfSuccess * 100}%;"></div>
                </div>
            </div>
            <div class="stat-item">
                <div class="stat-label">Max Level Success Rate</div>
                <div class="stat-value">${Math.round(pocket.maxLvlProbabilityOfSuccess * 100)}%</div>
                <div class="probability-bar">
                    <div class="probability-fill" style="width: ${Math.min(100, pocket.maxLvlProbabilityOfSuccess * 100)}%;"></div>
                </div>
            </div>
            <div class="stat-item">
                <div class="stat-label">Stun Risk</div>
                <div class="stat-value">
                    <div class="risk-indicator">
                        <i class="bi bi-heart-pulse-fill risk-icon"></i>
                        <span class="risk-text">${pocket.stunDamage} damage</span>
                    </div>
                </div>
            </div>
            <div class="stat-item">
                <div class="stat-label">Stun Message</div>
                <div class="stat-value">"${pocket.stunMessage}"</div>
            </div>
        `;
        
        detailsDiv.appendChild(statsDiv);
        
        // Add base loot section if available
        if (pocket.baseLoot && pocket.baseLoot.length > 0) {
            const baseLootSection = document.createElement('div');
            baseLootSection.className = 'loot-section';
            baseLootSection.innerHTML = `<h5 class="loot-header">Guaranteed Loot</h5>`;
            
            const baseLootItems = document.createElement('div');
            baseLootItems.className = 'loot-items';
            
            pocket.baseLoot.forEach(loot => {
                const lootItem = document.createElement('div');
                lootItem.className = 'loot-item';
                lootItem.innerHTML = `
                    <div class="loot-name">${loot.name} ${loot.isIOU ? '<span class="iou-tag">IOU</span>' : ''}</div>
                    <div class="loot-amount">
                        <span>x${loot.amount}</span>
                    </div>
                `;
                baseLootItems.appendChild(lootItem);
            });
            
            baseLootSection.appendChild(baseLootItems);
            detailsDiv.appendChild(baseLootSection);
        }
        
        // Add optional loot section if available
        if (pocket.loot && pocket.loot.length > 0) {
            const lootSection = document.createElement('div');
            lootSection.className = 'loot-section';
            lootSection.innerHTML = `<h5 class="loot-header">Possible Loot</h5>`;
            
            const lootItems = document.createElement('div');
            lootItems.className = 'loot-items';
            
            pocket.loot.forEach(loot => {
                const lootItem = document.createElement('div');
                lootItem.className = 'loot-item';
                lootItem.innerHTML = `
                    <div class="loot-name">${loot.name} ${loot.isIOU ? '<span class="iou-tag">IOU</span>' : ''}</div>
                    <div class="loot-amount">
                        <span>x${loot.amount}</span>
                        <span class="loot-odds">${Math.round(loot.odds * 100)}%</span>
                    </div>
                    <div class="probability-bar">
                        <div class="probability-fill" style="width: ${loot.odds * 100}%;"></div>
                    </div>
                `;
                lootItems.appendChild(lootItem);
            });
            
            lootSection.appendChild(lootItems);
            detailsDiv.appendChild(lootSection);
        } else if (!pocket.baseLoot || pocket.baseLoot.length === 0) {
            // No loot at all
            const noLootMsg = document.createElement('div');
            noLootMsg.className = 'no-loot-message';
            noLootMsg.textContent = 'No loot defined for this target.';
            detailsDiv.appendChild(noLootMsg);
        }
        
        card.appendChild(detailsDiv);
        
        // Add card to container
        container.appendChild(card);
        
        // Add click handler to view detailed analysis
        card.addEventListener('click', () => {
            showItemDetails(pocket);
        });
    });
}

// Apply pickpocket filters
function applyPickpocketFilters(data, container) {
    const minLevel = parseInt(document.getElementById('minCrimeLevel').value) || 0;
    const sortBy = document.getElementById('sortPockets').value;
    const lootFilter = document.getElementById('lootFilter').value.toLowerCase();
    
    // Filter data
    let filteredData = [...data];
    
    // Filter by minimum crime level
    if (minLevel > 0) {
        filteredData = filteredData.filter(pocket => {
            if (!pocket.requirements) return false;
            
            const crimeReq = pocket.requirements.find(req => req.skill === 'crime');
            return crimeReq && crimeReq.level >= minLevel;
        });
    }
    
    // Filter by loot
    if (lootFilter) {
        filteredData = filteredData.filter(pocket => {
            const hasMatchInBaseLoot = pocket.baseLoot && pocket.baseLoot.some(loot => 
                loot.name.toLowerCase().includes(lootFilter)
            );
            
            const hasMatchInLoot = pocket.loot && pocket.loot.some(loot => 
                loot.name.toLowerCase().includes(lootFilter)
            );
            
            return hasMatchInBaseLoot || hasMatchInLoot;
        });
    }
    
    // Sort data
    switch (sortBy) {
        case 'level':
            filteredData.sort((a, b) => {
                const aLevel = a.requirements ? (a.requirements.find(req => req.skill === 'crime')?.level || 0) : 0;
                const bLevel = b.requirements ? (b.requirements.find(req => req.skill === 'crime')?.level || 0) : 0;
                return aLevel - bLevel;
            });
            break;
        case 'level-desc':
            filteredData.sort((a, b) => {
                const aLevel = a.requirements ? (a.requirements.find(req => req.skill === 'crime')?.level || 0) : 0;
                const bLevel = b.requirements ? (b.requirements.find(req => req.skill === 'crime')?.level || 0) : 0;
                return bLevel - aLevel;
            });
            break;
        case 'xp':
            filteredData.sort((a, b) => (a.xp || 0) - (b.xp || 0));
            break;
        case 'xp-desc':
            filteredData.sort((a, b) => (b.xp || 0) - (a.xp || 0));
            break;
        case 'success':
            filteredData.sort((a, b) => (a.baseProbabilityOfSuccess || 0) - (b.baseProbabilityOfSuccess || 0));
            break;
        case 'success-desc':
            filteredData.sort((a, b) => (b.baseProbabilityOfSuccess || 0) - (a.baseProbabilityOfSuccess || 0));
            break;
    }
    
    // Render filtered data
    renderPickpocketItems(filteredData, container);
}

// Render world entity loot view
function renderWorldEntityLootView(data, container) {
    if (!Array.isArray(data) || data.length === 0) {
        container.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-box"></i>
                <h3>No world entity loot data available</h3>
                <p>This data source does not contain world entity loot definitions.</p>
            </div>
        `;
        return;
    }
    
    // Create filter options
    const filtersHTML = `
        <div class="filter-options">
            <div class="filter-group">
                <span class="filter-label">Type:</span>
                <select id="entityType" class="form-select form-select-sm">
                    <option value="all">All Types</option>
                    <option value="search">Search</option>
                    <option value="picklock">Picklock</option>
                    <option value="treasure">Treasure</option>
                </select>
            </div>
            <div class="filter-group">
                <span class="filter-label">Has Requirements:</span>
                <select id="hasRequirements" class="form-select form-select-sm">
                    <option value="all">All</option>
                    <option value="yes">Yes</option>
                    <option value="no">No</option>
                </select>
            </div>
            <div class="filter-group">
                <span class="filter-label">Min. XP:</span>
                <input type="number" id="minXP" class="form-control form-control-sm" min="0" style="width: 80px;">
            </div>
            <div class="filter-group">
                <span class="filter-label">Contains Loot:</span>
                <input type="text" id="lootNameFilter" class="form-control form-control-sm" placeholder="e.g. 'coin'">
            </div>
            <button id="applyEntityFilters" class="btn btn-sm btn-primary">Apply</button>
            <button id="resetEntityFilters" class="btn btn-sm btn-outline-secondary">Reset</button>
        </div>
    `;
    
    container.innerHTML = filtersHTML;
    
    // Create container for world loot cards
    const lootContainer = document.createElement('div');
    lootContainer.className = 'world-loot-view';
    container.appendChild(lootContainer);
    
    // Render all loot items
    renderWorldLootItems(data, lootContainer);
    
    // Setup filter events
    document.getElementById('applyEntityFilters').addEventListener('click', () => {
        applyEntityFilters(data, lootContainer);
    });
    
    document.getElementById('resetEntityFilters').addEventListener('click', () => {
        document.getElementById('entityType').value = 'all';
        document.getElementById('hasRequirements').value = 'all';
        document.getElementById('minXP').value = '';
        document.getElementById('lootNameFilter').value = '';
        renderWorldLootItems(data, lootContainer);
    });
}

// Render world loot items
function renderWorldLootItems(data, container) {
    container.innerHTML = '';
    
    data.forEach(entity => {
        // Determine entity type
        let entityType = 'search-type';
        let typeIcon = 'bi-search';
        
        if (entity.desc) {
            const desc = entity.desc.toLowerCase();
            if (desc.includes('picklock')) {
                entityType = 'picklock-type';
                typeIcon = 'bi-key-fill';
            } else if (desc.includes('treasure')) {
                entityType = 'treasure-type';
                typeIcon = 'bi-gem';
            }
        }
        
        // Determine difficulty based on success probability and requirements
        let difficultyClass = 'difficulty-easy';
        if (entity.requirements && entity.requirements.length > 0) {
            difficultyClass = 'difficulty-medium';
            
            // Further check difficulty based on success rate for picklocks
            if (entityType === 'picklock-type' && entity.baseProbabilityOfSuccess < 0.1) {
                difficultyClass = 'difficulty-hard';
            }
        }
        
        // Count total possible loot items
        const totalLoot = (entity.baseLoot ? entity.baseLoot.length : 0) +
                          (entity.loot ? entity.loot.length : 0);
        
        // Calculate total XP from rewards
        let totalXP = 0;
        if (entity.xpRewards && entity.xpRewards.length > 0) {
            entity.xpRewards.forEach(xp => {
                if (xp.minAmount) totalXP += xp.minAmount;
            });
        }
        
        // Create card
        const card = document.createElement('div');
        card.className = `world-loot-card ${entityType} ${difficultyClass}`;
        
        // Card header
        card.innerHTML = `
            <div class="loot-header">
                <div class="loot-title">
                    <i class="${typeIcon}"></i>
                    <h4>${entity.desc || `Entity #${entity._id}`}</h4>
                </div>
                ${totalXP > 0 ? `<span class="badge bg-success">${totalXP} XP</span>` : ''}
            </div>
        `;
        
        // Card details
        const detailsDiv = document.createElement('div');
        detailsDiv.className = 'loot-details';
        
        // Add key stats
        const statsDiv = document.createElement('div');
        statsDiv.className = 'loot-stats';
        
        // Show different stats based on entity type
        if (entityType === 'picklock-type') {
            statsDiv.innerHTML = `
                <div class="stat-item">
                    <div class="stat-label">Success Rate</div>
                    <div class="stat-value">${Math.round((entity.baseProbabilityOfSuccess || 0) * 100)}%</div>
                    <div class="probability-bar">
                        <div class="probability-fill" style="width: ${(entity.baseProbabilityOfSuccess || 0) * 100}%;"></div>
                    </div>
                </div>
                <div class="stat-item">
                    <div class="stat-label">Respawn Time</div>
                    <div class="stat-value">${entity.respawnTicks || 0} ticks</div>
                </div>
            `;
        } else {
            statsDiv.innerHTML = `
                <div class="stat-item">
                    <div class="stat-label">Loot Chance</div>
                    <div class="stat-value">${Math.round((entity.oddsOfHavingLootOnRespawn || 0) * 100)}%</div>
                    <div class="probability-bar">
                        <div class="probability-fill" style="width: ${(entity.oddsOfHavingLootOnRespawn || 0) * 100}%;"></div>
                    </div>
                </div>
                <div class="stat-item">
                    <div class="stat-label">Requirements</div>
                    <div class="stat-value">${entity.requirements && entity.requirements.length > 0 ? 'Yes' : 'None'}</div>
                </div>
            `;
        }
        
        detailsDiv.appendChild(statsDiv);
        
        // Add loot summary
        const lootSummary = document.createElement('div');
        lootSummary.className = 'loot-summary';
        lootSummary.innerHTML = `
            <div class="loot-count">
                <i class="bi bi-box"></i>
                <span>${totalLoot} Possible Items</span>
            </div>
            <button class="btn btn-sm btn-outline-primary view-loot-details">View Details</button>
        `;
        detailsDiv.appendChild(lootSummary);
        
        card.appendChild(detailsDiv);
        
        // Add card to container
        container.appendChild(card);
        
        // Add click handler for the whole card
        card.addEventListener('click', () => {
            showItemDetails(entity);
        });
    });
}

// Apply entity filters
function applyEntityFilters(data, container) {
    const entityType = document.getElementById('entityType').value;
    const hasRequirements = document.getElementById('hasRequirements').value;
    const minXP = parseInt(document.getElementById('minXP').value) || 0;
    const lootNameFilter = document.getElementById('lootNameFilter').value.toLowerCase();
    
    // Filter data
    let filteredData = [...data];
    
    // Filter by entity type
    if (entityType !== 'all') {
        filteredData = filteredData.filter(entity => {
            if (!entity.desc) return false;
            
            const desc = entity.desc.toLowerCase();
            if (entityType === 'picklock' && desc.includes('picklock')) return true;
            if (entityType === 'treasure' && desc.includes('treasure')) return true;
            if (entityType === 'search' && !desc.includes('picklock') && !desc.includes('treasure')) return true;
            
            return false;
        });
    }
    
    // Filter by requirements
    if (hasRequirements !== 'all') {
        filteredData = filteredData.filter(entity => {
            const hasReqs = entity.requirements && entity.requirements.length > 0;
            return hasRequirements === 'yes' ? hasReqs : !hasReqs;
        });
    }
    
    // Filter by minimum XP
    if (minXP > 0) {
        filteredData = filteredData.filter(entity => {
            if (!entity.xpRewards || entity.xpRewards.length === 0) return false;
            
            let totalXP = 0;
            entity.xpRewards.forEach(xp => {
                if (xp.minAmount) totalXP += xp.minAmount;
            });
            
            return totalXP >= minXP;
        });
    }
    
    // Filter by loot name
    if (lootNameFilter) {
        filteredData = filteredData.filter(entity => {
            const hasMatchInBaseLoot = entity.baseLoot && entity.baseLoot.some(loot => 
                loot.name && loot.name.toLowerCase().includes(lootNameFilter)
            );
            
            const hasMatchInLoot = entity.loot && entity.loot.some(loot => 
                loot.name && loot.name.toLowerCase().includes(lootNameFilter)
            );
            
            return hasMatchInBaseLoot || hasMatchInLoot;
        });
    }
    
    // Render filtered data
    renderWorldLootItems(filteredData, container);
}

// Render spells view with enhanced UI
function renderSpellsView(data, container) {
    if (!Array.isArray(data) || data.length === 0) {
        container.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-magic"></i>
                <h3>No spell data available</h3>
                <p>This data source does not contain spell definitions.</p>
            </div>
        `;
        return;
    }
    
    // Create filter controls
    const filterControls = document.createElement('div');
    filterControls.className = 'filter-options';
    filterControls.innerHTML = `
        <div class="filter-group">
            <span class="filter-label">Filter by Type:</span>
            <select id="filterSpellType" class="form-control form-control-sm">
                <option value="all">All Types</option>
                <option value="combat">Combat</option>
                <option value="teleport">Teleport</option>
                <option value="inventory">Inventory</option>
                <option value="status">Status</option>
            </select>
        </div>
        <div class="filter-group">
            <span class="filter-label">Min Level:</span>
            <input type="number" id="minSpellLevel" min="1" max="99" class="form-control form-control-sm" style="width: 70px;">
        </div>
        <div class="filter-group">
            <span class="filter-label">Sort by:</span>
            <select id="sortSpells" class="form-control form-control-sm">
                <option value="level">Level (Low to High)</option>
                <option value="level-desc">Level (High to Low)</option>
                <option value="damage">Damage (Low to High)</option>
                <option value="damage-desc">Damage (High to Low)</option>
                <option value="exp">XP (Low to High)</option>
                <option value="exp-desc">XP (High to Low)</option>
            </select>
        </div>
        <button id="applySpellFilters" class="btn btn-sm btn-primary">Apply</button>
        <button id="resetSpellFilters" class="btn btn-sm btn-outline-secondary">Reset</button>
    `;
    
    container.appendChild(filterControls);
    
    // Add spell schools legend
    const spellLegend = document.createElement('div');
    spellLegend.className = 'spell-legend';
    spellLegend.innerHTML = `
        <h5>Spell Types</h5>
        <div class="spell-types">
            <div class="spell-type-item">
                <div class="spell-type-icon combat-spell">
                    <i class="bi bi-lightning-fill"></i>
                </div>
                <div class="spell-type-name">Combat</div>
            </div>
            <div class="spell-type-item">
                <div class="spell-type-icon teleport-spell">
                    <i class="bi bi-magic"></i>
                </div>
                <div class="spell-type-name">Teleport</div>
            </div>
            <div class="spell-type-item">
                <div class="spell-type-icon inventory-spell">
                    <i class="bi bi-bag-fill"></i>
                </div>
                <div class="spell-type-name">Inventory</div>
            </div>
            <div class="spell-type-item">
                <div class="spell-type-icon status-spell">
                    <i class="bi bi-shield-fill"></i>
                </div>
                <div class="spell-type-name">Status</div>
            </div>
        </div>
        <h5>Elements</h5>
        <div class="spell-elements">
            <div class="spell-element-item">
                <div class="spell-element-icon water-element">
                    <i class="bi bi-droplet-fill"></i>
                </div>
                <div class="spell-element-name">Water</div>
            </div>
            <div class="spell-element-item">
                <div class="spell-element-icon fire-element">
                    <i class="bi bi-fire"></i>
                </div>
                <div class="spell-element-name">Fire</div>
            </div>
            <div class="spell-element-item">
                <div class="spell-element-icon nature-element">
                    <i class="bi bi-flower1"></i>
                </div>
                <div class="spell-element-name">Nature</div>
            </div>
            <div class="spell-element-item">
                <div class="spell-element-icon blood-element">
                    <i class="bi bi-heart-fill"></i>
                </div>
                <div class="spell-element-name">Blood</div>
            </div>
        </div>
    `;
    
    container.appendChild(spellLegend);
    
    // Create container for spell cards
    const spellsContainer = document.createElement('div');
    spellsContainer.className = 'spells-view';
    container.appendChild(spellsContainer);
    
    // Render spell cards
    renderSpellCards(data, spellsContainer);
    
    // Set up event listeners for filters
    document.getElementById('applySpellFilters').addEventListener('click', () => {
        applySpellFilters(data, spellsContainer);
    });
    
    document.getElementById('resetSpellFilters').addEventListener('click', () => {
        document.getElementById('filterSpellType').value = 'all';
        document.getElementById('minSpellLevel').value = '';
        document.getElementById('sortSpells').value = 'level';
        renderSpellCards(data, spellsContainer);
    });
}

// Render spell cards
function renderSpellCards(data, container) {
    container.innerHTML = '';
    
    data.forEach(spell => {
        // Create card for each spell
        const card = document.createElement('div');
        card.className = `spell-card ${spell.type}-spell`;
        
        // Detect element from spell name or recipe
        const element = detectSpellElement(spell);
        if (element) {
            card.classList.add(`${element}-element`);
        }
        
        // Determine level difficulty
        let levelClass = 'level-beginner';
        if (spell.lvl >= 50) {
            levelClass = 'level-master';
        } else if (spell.lvl >= 25) {
            levelClass = 'level-adept';
        }
        
        // Convert spell type to capitalize first letter
        const typeFormatted = spell.type.charAt(0).toUpperCase() + spell.type.slice(1);
        
        // Get icon based on spell type
        const typeIcon = getSpellTypeIcon(spell.type);
        
        // Generate card content
        card.innerHTML = `
            <div class="spell-header ${levelClass}">
                <div class="spell-title">
                    <h4>${spell.name}</h4>
                    <div class="spell-badges">
                        <span class="spell-type-badge">
                            <i class="${typeIcon}"></i> ${typeFormatted}
                        </span>
                        <span class="spell-level-badge">Level ${spell.lvl}</span>
                    </div>
                </div>
            </div>
            <div class="spell-details">
                <div class="spell-description">${spell.desc}</div>
                <div class="spell-stats">
                    ${spell.type === 'combat' ? `
                        <div class="spell-stat">
                            <div class="stat-label">Max Damage</div>
                            <div class="stat-value">${spell.maxDamage}</div>
                        </div>
                    ` : ''}
                    <div class="spell-stat">
                        <div class="stat-label">XP</div>
                        <div class="stat-value">${spell.exp}</div>
                    </div>
                    ${spell.recipe && spell.recipe.length > 0 ? `
                        <div class="spell-stat">
                            <div class="stat-label">Materials</div>
                            <div class="stat-value">${spell.recipe.length} items</div>
                        </div>
                    ` : ''}
                </div>
                ${spell.requirements ? `
                    <div class="spell-requirements">
                        <i class="bi bi-exclamation-circle"></i> Has requirements
                    </div>
                ` : ''}
                <button class="btn btn-sm btn-outline-primary view-spell-details">
                    <i class="bi bi-eye"></i> View Details
                </button>
            </div>
        `;
        
        // Add click event to view details
        card.querySelector('.view-spell-details').addEventListener('click', (e) => {
            e.stopPropagation();
            showSpellDetails(spell);
        });
        
        // Add the entire card as clickable
        card.addEventListener('click', () => {
            showSpellDetails(spell);
        });
        
        container.appendChild(card);
    });
}

// Detect element from spell name or recipe
function detectSpellElement(spell) {
    const name = spell.name.toLowerCase();
    
    if (name.includes('water')) return 'water';
    if (name.includes('fire')) return 'fire';
    if (name.includes('nature')) return 'nature';
    if (name.includes('blood')) return 'blood';
    
    return null;
}

// Get icon class based on spell type
function getSpellTypeIcon(type) {
    switch (type) {
        case 'combat': return 'bi bi-lightning-fill';
        case 'teleport': return 'bi bi-magic';
        case 'inventory': return 'bi bi-bag-fill';
        case 'status': return 'bi bi-shield-fill';
        default: return 'bi bi-question-circle';
    }
}

// Apply spell filters
function applySpellFilters(data, container) {
    const type = document.getElementById('filterSpellType').value;
    const minLevel = parseInt(document.getElementById('minSpellLevel').value) || 0;
    const sortBy = document.getElementById('sortSpells').value;
    
    // Filter data
    let filteredData = [...data];
    
    // Filter by type
    if (type !== 'all') {
        filteredData = filteredData.filter(spell => spell.type === type);
    }
    
    // Filter by level
    if (minLevel > 0) {
        filteredData = filteredData.filter(spell => spell.lvl >= minLevel);
    }
    
    // Sort data
    switch (sortBy) {
        case 'level':
            filteredData.sort((a, b) => a.lvl - b.lvl);
            break;
        case 'level-desc':
            filteredData.sort((a, b) => b.lvl - a.lvl);
            break;
        case 'damage':
            filteredData.sort((a, b) => (a.maxDamage || 0) - (b.maxDamage || 0));
            break;
        case 'damage-desc':
            filteredData.sort((a, b) => (b.maxDamage || 0) - (a.maxDamage || 0));
            break;
        case 'exp':
            filteredData.sort((a, b) => a.exp - b.exp);
            break;
        case 'exp-desc':
            filteredData.sort((a, b) => b.exp - a.exp);
            break;
    }
    
    // Render filtered data
    renderSpellCards(filteredData, container);
}

// Show spell details in a dedicated panel
function showSpellDetails(spell) {
    const detailsPanel = document.getElementById('dataDetails');
    detailsPanel.classList.add('open');
    
    let detailsHTML = `
        <div class="details-header">
            <h3 class="${detectSpellElement(spell)}-text">
                <i class="${getSpellTypeIcon(spell.type)}"></i> ${spell.name}
            </h3>
            <button id="closeDetails" class="btn btn-sm btn-outline-secondary">
                <i class="bi bi-x-lg"></i>
            </button>
        </div>
        <div class="details-content">
            <div class="spell-details-card">
                <div class="spell-meta">
                    <div class="spell-type">
                        <span class="meta-label">Type</span>
                        <span class="meta-value ${spell.type}-text">
                            <i class="${getSpellTypeIcon(spell.type)}"></i> ${spell.type.charAt(0).toUpperCase() + spell.type.slice(1)}
                        </span>
                    </div>
                    <div class="spell-level">
                        <span class="meta-label">Required Level</span>
                        <span class="meta-value">${spell.lvl}</span>
                    </div>
                    <div class="spell-exp">
                        <span class="meta-label">Experience</span>
                        <span class="meta-value">${spell.exp} XP</span>
                    </div>
                </div>
                
                <div class="spell-description-full">
                    <h4>Description</h4>
                    <p>${spell.desc}</p>
                </div>
                
                ${spell.type === 'combat' ? `
                <div class="spell-damage-section">
                    <h4>Damage</h4>
                    <div class="damage-display">
                        <div class="damage-value">${spell.maxDamage}</div>
                        <div class="damage-bar" style="width: ${Math.min(100, spell.maxDamage * 3)}%"></div>
                    </div>
                    ${spell.splashDamage ? `
                    <div class="splash-damage">
                        <h5>Splash Damage</h5>
                        <p>Size: ${spell.splashDamage.size} tiles</p>
                        <p>Damage: ${spell.splashDamage.damageAmountsFromCenter.join(', ')} of base damage</p>
                    </div>
                    ` : ''}
                </div>
                ` : ''}
            </div>
            
            ${spell.recipe && spell.recipe.length > 0 ? `
            <div class="recipe-section">
                <h4>Required Materials</h4>
                <div class="recipe-items">
                    ${spell.recipe.map(item => `
                    <div class="recipe-item">
                        <div class="item-id">#${item.itemId}</div>
                        <div class="item-amount">x${item.amount}</div>
                    </div>
                    `).join('')}
                </div>
            </div>
            ` : ''}
            
            ${spell.requirements ? `
            <div class="requirements-section">
                <h4>Special Requirements</h4>
                <div class="requirements-list">
                    ${Array.isArray(spell.requirements) ? spell.requirements.map(req => `
                    <div class="requirement-item">
                        <i class="bi bi-check-circle-fill"></i>
                        <span>${req.desc || JSON.stringify(req)}</span>
                    </div>
                    `).join('') : '<div class="requirement-item"><span>Has special requirements</span></div>'}
                </div>
            </div>
            ` : ''}
            
            <div class="details-actions mt-3">
                <button id="analyzeSpell" class="btn btn-primary">
                    <i class="bi bi-robot"></i> Get AI Insights
                </button>
            </div>
        </div>
    `;
    
    detailsPanel.innerHTML = detailsHTML;
    
    // Set up close button event
    document.getElementById('closeDetails').addEventListener('click', () => {
        detailsPanel.classList.remove('open');
    });
    
    // Set up AI analysis event
    document.getElementById('analyzeSpell').addEventListener('click', async () => {
        const analyzeBtn = document.getElementById('analyzeSpell');
        analyzeBtn.disabled = true;
        analyzeBtn.innerHTML = `<i class="bi bi-hourglass-split"></i> Analyzing...`;
        
        try {
            const insights = await aiAssistant.suggestStrategies(dataStore.currentSource, spell);
            
            // Add insights to the details panel
            const insightsSection = document.createElement('div');
            insightsSection.className = 'ai-insights mt-3';
            insightsSection.innerHTML = `
                <h4><i class="bi bi-lightbulb"></i> AI Insights</h4>
                <div class="insights-content">${marked.parse(insights)}</div>
            `;
            
            // Replace the button with the insights
            document.querySelector('.details-actions').replaceWith(insightsSection);
        } catch (error) {
            console.error("Error getting AI insights:", error);
            analyzeBtn.innerHTML = `<i class="bi bi-exclamation-triangle"></i> Error analyzing spell`;
            setTimeout(() => {
                analyzeBtn.disabled = false;
                analyzeBtn.innerHTML = `<i class="bi bi-robot"></i> Get AI Insights`;
            }, 2000);
        }
    });
}

// Generate a chart for spell progression comparison
function generateSpellProgressChart(chartContainer) {
    // Clear container
    chartContainer.innerHTML = '<canvas id="spellChart"></canvas>';
    
    // Get spell data
    const spells = dataStore.spelldefs;
    
    // Organize combat spells for progression comparison
    const combatSpells = spells.filter(spell => spell.type === 'combat');
    
    if (combatSpells.length === 0) {
        chartContainer.innerHTML = '<div class="text-center p-4">No combat spells available for comparison.</div>';
        return;
    }
    
    // Create chart
    const ctx = document.getElementById('spellChart').getContext('2d');
    new Chart(ctx, {
        type: 'scatter',
        data: {
            datasets: [{
                label: 'Combat Spells',
                data: combatSpells.map(spell => ({
                    x: spell.lvl,
                    y: spell.maxDamage,
                    spell: spell.name
                })),
                backgroundColor: combatSpells.map(spell => {
                    const element = detectSpellElement(spell);
                    if (element === 'water') return 'rgba(0, 100, 255, 0.7)';
                    if (element === 'fire') return 'rgba(255, 50, 50, 0.7)';
                    if (element === 'nature') return 'rgba(50, 180, 50, 0.7)';
                    if (element === 'blood') return 'rgba(180, 20, 20, 0.7)';
                    return 'rgba(150, 150, 150, 0.7)';
                }),
                pointRadius: 8,
                pointHoverRadius: 12
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            scales: {
                x: {
                    title: {
                        display: true,
                        text: 'Required Level',
                        color: '#e0e0e0'
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    },
                    ticks: {
                        color: '#e0e0e0'
                    }
                },
                y: {
                    title: {
                        display: true,
                        text: 'Max Damage',
                        color: '#e0e0e0'
                    },
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    },
                    ticks: {
                        color: '#e0e0e0'
                    }
                }
            },
            plugins: {
                tooltip: {
                    callbacks: {
                        label: function(context) {
                            const spell = context.raw.spell;
                            const level = context.raw.x;
                            const damage = context.raw.y;
                            return `${spell} - Level: ${level}, Damage: ${damage}`;
                        }
                    }
                },
                legend: {
                    labels: {
                        color: '#e0e0e0'
                    }
                }
            }
        }
    });
}

// Initialize the app when document is loaded
document.addEventListener('DOMContentLoaded', initApp);