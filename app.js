// Data store to hold all loaded JSON data
const dataStore = {
    specialcoordinatesdefs: null,
    pickpocketdefs: null,
    worldentitylootdefs: null,
    spelldefs: null,
    questdefs: null,
    npcentitydefs: null,
    npcloot: null,
    shopdefs: null,
    currentSource: null,
    currentData: null,
    currentView: 'table',
    selectedItem: null
};

// AI Assistant
const aiAssistant = {
    conversationHistory: [],
    isProcessing: false,
    
    async processQuery(query) {
        this.isProcessing = true;
        
        const newMessage = {
            role: "user",
            content: query
        };
        
        this.conversationHistory.push(newMessage);
        this.conversationHistory = this.conversationHistory.slice(-10);
        
        try {
            const completion = await websim.chat.completions.create({
                messages: [
                    {
                        role: "system",
                        content: `You are an AI assistant specializing in game data analysis. Help users understand and strategize based on the game data.
                        The following JSON data structures are available:
                        - specialcoordinatesdefs: Special locations in the game world
                        - pickpocketdefs: Items that can be pickpocketed
                        - worldentitylootdefs: Loot from world entities
                        - spelldefs: Information about spells and their effects
                        - questdefs: Quest information
                        - npcentitydefs: NPC information
                        - npcloot: Loot tables for NPCs
                        - shopdefs: Items available in shops
                        
                        When asked a question, use your knowledge of RPG games to provide insights, suggest strategies, or analyze relationships between game elements.
                        If asked to perform analysis on specific data, explain how you would approach it.
                        Always provide specific, actionable advice when possible.`
                    },
                    ...this.conversationHistory
                ]
            });
            
            this.conversationHistory.push(completion);
            this.isProcessing = false;
            return completion.content;
        } catch (error) {
            console.error("Error processing query:", error);
            this.isProcessing = false;
            return "Sorry, I encountered an error processing your request. Please try again.";
        }
    },
    
    async analyzeData(dataSource, filter = null) {
        try {
            let dataToAnalyze = dataStore[dataSource];
            if (!dataToAnalyze) {
                return "No data available for analysis.";
            }
            
            if (filter) {
                // Apply filter if provided
                dataToAnalyze = this.filterData(dataToAnalyze, filter);
            }
            
            // Create a stringified version of the data with size limits
            const dataSample = JSON.stringify(
                Array.isArray(dataToAnalyze) 
                    ? dataToAnalyze.slice(0, 10) 
                    : dataToAnalyze
            ).substring(0, 4000) + "...";
            
            const prompt = `Analyze this ${dataSource} data and provide insights: ${dataSample}`;
            
            const completion = await websim.chat.completions.create({
                messages: [
                    {
                        role: "system",
                        content: `You are a data analysis assistant. Examine the provided game data sample and identify patterns, strategies, or interesting insights. Focus on what would be most valuable to a player.`
                    },
                    {
                        role: "user",
                        content: prompt
                    }
                ]
            });
            
            return completion.content;
        } catch (error) {
            console.error("Error analyzing data:", error);
            return "Sorry, I encountered an error analyzing this data. Please try with a smaller dataset or a different query.";
        }
    },
    
    async suggestStrategies(dataSource, item) {
        try {
            const prompt = `Suggest strategies for a player related to this ${dataSource} item: ${JSON.stringify(item)}`;
            
            const completion = await websim.chat.completions.create({
                messages: [
                    {
                        role: "system",
                        content: `You are a game strategy advisor. Provide specific, actionable advice for players based on the given game item data. Consider optimal usage, combinations with other game elements, and potential pitfalls.`
                    },
                    {
                        role: "user",
                        content: prompt
                    }
                ]
            });
            
            return completion.content;
        } catch (error) {
            console.error("Error suggesting strategies:", error);
            return "Sorry, I couldn't generate strategies for this item. Please try with a different item.";
        }
    },
    
    // Added missing filterData function
    filterData(data, filter) {
        if (!Array.isArray(data)) return data;
        
        return data.filter(item => {
            for (const key in filter) {
                if (item[key] !== filter[key]) {
                    return false;
                }
            }
            return true;
        });
    }
};

// Initialize the application
async function initApp() {
    setupEventListeners();
    try {
        await loadAllData();
        updateDataSourcesList();
        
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

// Set up event listeners
function setupEventListeners() {
    // Sidebar toggle
    document.getElementById('toggleSidebar').addEventListener('click', () => {
        document.querySelector('.sidebar').classList.toggle('collapsed');
    });
    
    // Data source selection
    document.getElementById('dataSources').addEventListener('click', (e) => {
        if (e.target.tagName === 'LI') {
            const source = e.target.getAttribute('data-source');
            selectDataSource(source);
            
            // Update active class
            document.querySelectorAll('#dataSources li').forEach(li => {
                li.classList.remove('active');
            });
            e.target.classList.add('active');
        }
    });
    
    // View toggles
    document.getElementById('tableView').addEventListener('click', () => setView('table'));
    document.getElementById('cardView').addEventListener('click', () => setView('card'));
    document.getElementById('chartView').addEventListener('click', () => setView('chart'));
    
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
}

// Load all JSON data
async function loadAllData() {
    try {
        showLoading(true);
        
        const sources = [
            'specialcoordinatesdefs',
            'pickpocketdefs',
            'worldentitylootdefs',
            'spelldefs',
            'questdefs',
            'npcentitydefs',
            'npcloot',
            'shopdefs'
        ];
        
        const promises = sources.map(source => 
            fetch(`./${source}.json`) 
                .then(response => {
                    if (!response.ok) {
                        throw new Error(`HTTP error! Status: ${response.status}`);
                    }
                    return response.json();
                })
                .then(data => {
                    dataStore[source] = data;
                    return { source, success: true };
                })
                .catch(error => {
                    console.error(`Error loading ${source}:`, error);
                    return { source, success: false };
                })
        );
        
        const results = await Promise.all(promises);
        
        const failedSources = results
            .filter(result => !result.success)
            .map(result => result.source);
        
        if (failedSources.length > 0) {
            showNotification(`Failed to load: ${failedSources.join(', ')}`, 'error');
        } else {
            showNotification('All data loaded successfully', 'success');
        }
    } catch (error) {
        console.error('Error loading data:', error);
        showNotification('Error loading data', 'error');
        throw error; 
    } finally {
        showLoading(false);
    }
}

// Update the data sources list with loading status
function updateDataSourcesList() {
    const dataSourcesList = document.getElementById('dataSources');
    const sources = dataSourcesList.querySelectorAll('li');
    
    sources.forEach(source => {
        const sourceId = source.getAttribute('data-source');
        if (dataStore[sourceId]) {
            source.classList.add('loaded');
            
            // Add count of items if it's an array
            if (Array.isArray(dataStore[sourceId])) {
                const count = dataStore[sourceId].length;
                source.innerHTML = `${source.textContent.split(' ')[0]} <span class="count">(${count})</span>`;
            }
        } else {
            source.classList.add('error');
        }
    });
}

// Select and display a data source
function selectDataSource(source) {
    if (!dataStore[source]) {
        showNotification(`Data source ${source} is not loaded`, 'error');
        return;
    }
    
    dataStore.currentSource = source;
    dataStore.currentData = dataStore[source];
    
    renderData();
    
    // Automatically get AI insights for the selected data
    if (document.querySelector('.ai-assistant').classList.contains('open')) {
        getDataInsights(source);
    }
}

// Render data based on the current view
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

// Render data as a table
function renderTableView(data, container) {
    if (!Array.isArray(data) && typeof data === 'object') {
        // Convert object to array of key-value pairs
        data = Object.entries(data).map(([key, value]) => ({
            key,
            value: typeof value === 'object' ? JSON.stringify(value) : value
        }));
    }
    
    if (!Array.isArray(data) || data.length === 0) {
        container.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-exclamation-triangle"></i>
                <h3>No data available</h3>
                <p>The selected source contains no data or is not in the expected format.</p>
            </div>
        `;
        return;
    }
    
    // Get columns from the first item
    const firstItem = data[0];
    const columns = Object.keys(firstItem);
    
    const table = document.createElement('table');
    table.className = 'data-table';
    
    // Create header
    const thead = document.createElement('thead');
    const headerRow = document.createElement('tr');
    columns.forEach(column => {
        const th = document.createElement('th');
        th.textContent = column.charAt(0).toUpperCase() + column.slice(1);
        headerRow.appendChild(th);
    });
    thead.appendChild(headerRow);
    table.appendChild(thead);
    
    // Create body
    const tbody = document.createElement('tbody');
    data.forEach((item, index) => {
        const row = document.createElement('tr');
        row.setAttribute('data-index', index);
        
        columns.forEach(column => {
            const td = document.createElement('td');
            let value = item[column];
            
            // Format the cell content based on data type
            if (value === null || value === undefined) {
                td.textContent = '-';
            } else if (typeof value === 'object') {
                td.textContent = Array.isArray(value) ? `[Array: ${value.length}]` : '{Object}';
                td.classList.add('expandable');
            } else if (typeof value === 'boolean') {
                td.textContent = value ? '✓' : '✗';
                td.classList.add(value ? 'true' : 'false');
            } else {
                td.textContent = String(value);
            }
            
            row.appendChild(td);
        });
        
        row.addEventListener('click', () => showItemDetails(item));
        tbody.appendChild(row);
    });
    
    table.appendChild(tbody);
    container.appendChild(table);
}

// Render data as cards
function renderCardView(data, container) {
    if (!Array.isArray(data) && typeof data === 'object') {
        // Convert object to array
        data = Object.entries(data).map(([key, value]) => ({
            key,
            value
        }));
    }
    
    if (!Array.isArray(data) || data.length === 0) {
        container.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-exclamation-triangle"></i>
                <h3>No data available</h3>
                <p>The selected source contains no data or is not in the expected format.</p>
            </div>
        `;
        return;
    }
    
    const cardView = document.createElement('div');
    cardView.className = 'card-view';
    
    data.forEach((item, index) => {
        const card = document.createElement('div');
        card.className = 'data-card';
        card.setAttribute('data-index', index);
        
        // Get the title property (usually id, name, or the first property)
        let titleProp = 'name';
        if (!item.name) {
            titleProp = item.id ? 'id' : Object.keys(item)[0];
        }
        
        card.innerHTML = `
            <h4>${item[titleProp]}</h4>
            <div class="card-content">
                ${Object.entries(item)
                    .slice(0, 5) // Limit to first 5 properties
                    .map(([key, value]) => `
                        <div class="data-property">
                            <div class="property-name">${key}:</div>
                            <div class="property-value">${formatPropertyValue(value)}</div>
                        </div>
                    `).join('')}
                ${Object.keys(item).length > 5 ? `<div class="more-properties">+${Object.keys(item).length - 5} more properties</div>` : ''}
            </div>
        `;
        
        card.addEventListener('click', () => showItemDetails(item));
        cardView.appendChild(card);
    });
    
    container.appendChild(cardView);
}

// Render data as a chart
function renderChartView(data, container) {
    if (!Array.isArray(data)) {
        container.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-exclamation-triangle"></i>
                <h3>Cannot visualize this data</h3>
                <p>Chart view works best with array data. Try selecting a different data source or view type.</p>
            </div>
        `;
        return;
    }
    
    // Create chart options section
    const chartOptions = document.createElement('div');
    chartOptions.className = 'chart-options';
    chartOptions.innerHTML = `
        <h3>Chart Visualization</h3>
        <div class="options-form">
            <div class="form-group">
                <label for="chartType">Chart Type:</label>
                <select id="chartType" class="form-control">
                    <option value="bar">Bar Chart</option>
                    <option value="pie">Pie Chart</option>
                    <option value="line">Line Chart</option>
                    <option value="scatter">Scatter Plot</option>
                </select>
            </div>
            <div class="form-group">
                <label for="dataProperty">Data Property:</label>
                <select id="dataProperty" class="form-control">
                    ${Object.keys(data[0] || {}).map(key => `<option value="${key}">${key}</option>`).join('')}
                </select>
            </div>
            <button id="generateChart" class="btn btn-primary">Generate Chart</button>
        </div>
    `;
    
    container.appendChild(chartOptions);
    
    // Create chart container
    const chartContainer = document.createElement('div');
    chartContainer.className = 'chart-container';
    chartContainer.innerHTML = `<canvas id="dataChart"></canvas>`;
    container.appendChild(chartContainer);
    
    // Set up chart generation event
    document.getElementById('generateChart').addEventListener('click', () => {
        const chartType = document.getElementById('chartType').value;
        const property = document.getElementById('dataProperty').value;
        
        generateChart(data, chartType, property);
    });
    
    // Generate default chart
    setTimeout(() => {
        if (data.length > 0 && Object.keys(data[0]).length > 0) {
            const defaultProperty = Object.keys(data[0])[0];
            generateChart(data, 'bar', defaultProperty);
        }
    }, 100);
}

// Generate a chart using Chart.js
function generateChart(data, type, property) {
    const canvas = document.getElementById('dataChart');
    
    // Destroy previous chart if it exists
    if (window.currentChart) {
        window.currentChart.destroy();
    }
    
    // Aggregate data based on property
    const aggregatedData = {};
    
    data.forEach(item => {
        if (item[property] !== undefined) {
            const value = item[property];
            const key = typeof value === 'object' ? JSON.stringify(value) : String(value);
            
            if (!aggregatedData[key]) {
                aggregatedData[key] = 0;
            }
            aggregatedData[key]++;
        }
    });
    
    // Prepare chart data
    const labels = Object.keys(aggregatedData);
    const values = Object.values(aggregatedData);
    
    // Generate random colors
    const colors = labels.map(() => {
        const r = Math.floor(Math.random() * 200) + 55;
        const g = Math.floor(Math.random() * 200) + 55;
        const b = Math.floor(Math.random() * 200) + 55;
        return `rgba(${r}, ${g}, ${b}, 0.7)`;
    });
    
    // Create the chart
    window.currentChart = new Chart(canvas, {
        type: type,
        data: {
            labels: labels,
            datasets: [{
                label: `Distribution of ${property}`,
                data: values,
                backgroundColor: colors,
                borderColor: colors.map(color => color.replace('0.7', '1')),
                borderWidth: 1
            }]
        },
        options: {
            responsive: true,
            maintainAspectRatio: false,
            plugins: {
                legend: {
                    display: type === 'pie',
                    position: 'right',
                    labels: {
                        color: '#e0e0e0'
                    }
                },
                tooltip: {
                    enabled: true
                }
            },
            scales: type !== 'pie' ? {
                y: {
                    beginAtZero: true,
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    },
                    ticks: {
                        color: '#e0e0e0'
                    }
                },
                x: {
                    grid: {
                        color: 'rgba(255, 255, 255, 0.1)'
                    },
                    ticks: {
                        color: '#e0e0e0',
                        maxRotation: 45,
                        minRotation: 45
                    }
                }
            } : {}
        }
    });
}

// Show details for a selected item
function showItemDetails(item) {
    const detailsPanel = document.getElementById('dataDetails');
    dataStore.selectedItem = item;
    
    detailsPanel.classList.add('open');
    
    // Create details content
    let detailsHTML = `
        <div class="details-header">
            <h3>Item Details</h3>
            <button id="closeDetails" class="btn btn-sm"><i class="bi bi-x-lg"></i></button>
        </div>
        <div class="details-content">
    `;
    
    // Add all properties
    detailsHTML += Object.entries(item).map(([key, value]) => `
        <div class="detail-item">
            <div class="detail-label">${key}</div>
            <div class="detail-value">${formatDetailValue(value)}</div>
        </div>
    `).join('');
    
    // Add AI strategy button
    detailsHTML += `
        <div class="ai-actions mt-4">
            <button id="getStrategy" class="btn btn-primary">
                <i class="bi bi-lightbulb"></i> Get AI Strategy
            </button>
        </div>
    `;
    
    detailsHTML += `</div>`;
    detailsPanel.innerHTML = detailsHTML;
    
    // Set up close button
    document.getElementById('closeDetails').addEventListener('click', () => {
        detailsPanel.classList.remove('open');
    });
    
    // Set up strategy button
    document.getElementById('getStrategy').addEventListener('click', () => {
        getItemStrategy(item);
    });
}

// Get AI strategy for a specific item
async function getItemStrategy(item) {
    const detailsPanel = document.getElementById('dataDetails');
    
    // Show loading in the details panel
    const aiActions = detailsPanel.querySelector('.ai-actions');
    aiActions.innerHTML = `
        <div class="loading-spinner"></div>
        <p class="mt-2">Generating strategies...</p>
    `;
    
    // Get strategies from AI
    const strategies = await aiAssistant.suggestStrategies(dataStore.currentSource, item);
    
    // Update the details panel with strategies
    aiActions.innerHTML = `
        <h4 class="mt-3 mb-3">AI Strategy Suggestions</h4>
        <div class="strategy-content">${marked.parse(strategies)}</div>
        <button id="getStrategy" class="btn btn-primary mt-3">
            <i class="bi bi-lightbulb"></i> Regenerate Strategy
        </button>
    `;
    
    // Set up regenerate button
    document.getElementById('getStrategy').addEventListener('click', () => {
        getItemStrategy(item);
    });
    
    // If AI assistant is open, also add the strategy there
    if (document.querySelector('.ai-assistant').classList.contains('open')) {
        addAIMessage(`Here's my strategy for the selected item:\n\n${strategies}`);
    }
}

// Get AI insights for the selected data source
async function getDataInsights(source) {
    // Add a loading message to chat
    const chatMessages = document.getElementById('chatMessages');
    chatMessages.innerHTML += `
        <div class="message ai-message loading-message">
            <div class="loading-dots">Analyzing data<span>.</span><span>.</span><span>.</span></div>
        </div>
    `;
    
    // Scroll to bottom
    chatMessages.scrollTop = chatMessages.scrollHeight;
    
    // Get insights from AI
    const insights = await aiAssistant.analyzeData(source);
    
    // Remove loading message
    const loadingMessage = chatMessages.querySelector('.loading-message');
    if (loadingMessage) {
        loadingMessage.remove();
    }
    
    // Add insights to chat
    addAIMessage(`Here's my analysis of the ${source} data:\n\n${insights}`);
}

// Toggle the AI Assistant panel
function toggleAIAssistant() {
    const assistant = document.querySelector('.ai-assistant');
    assistant.classList.toggle('open');
    
    // If opening, get insights for current data
    if (assistant.classList.contains('open') && dataStore.currentSource) {
        getDataInsights(dataStore.currentSource);
    }
}

// Send a message to the AI Assistant
async function sendMessageToAI() {
    const input = document.getElementById('assistantInput');
    const message = input.value.trim();
    
    if (!message) return;
    
    // Clear input
    input.value = '';
    
    // Add user message to chat
    addUserMessage(message);
    
    // Show typing indicator
    const chatMessages = document.getElementById('chatMessages');
    chatMessages.innerHTML += `
        <div class="message ai-message typing-indicator">
            <div class="loading-dots">AI is typing<span>.</span><span>.</span><span>.</span></div>
        </div>
    `;
    
    // Scroll to bottom
    chatMessages.scrollTop = chatMessages.scrollHeight;
    
    // Process query with AI
    const response = await aiAssistant.processQuery(message);
    
    // Remove typing indicator
    const typingIndicator = document.querySelector('.typing-indicator');
    if (typingIndicator) {
        typingIndicator.remove();
    }
    
    // Add AI response to chat
    addAIMessage(response);
}

// Add a user message to the chat
function addUserMessage(message) {
    const chatMessages = document.getElementById('chatMessages');
    chatMessages.innerHTML += `
        <div class="message user-message">
            ${message}
        </div>
    `;
    
    // Scroll to bottom
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Add an AI message to the chat
function addAIMessage(message) {
    const chatMessages = document.getElementById('chatMessages');
    chatMessages.innerHTML += `
        <div class="message ai-message">
            ${marked.parse(message)}
        </div>
    `;
    
    // Scroll to bottom
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Perform a search across data
function performSearch() {
    const searchInput = document.getElementById('searchInput');
    const query = searchInput.value.trim().toLowerCase();
    
    if (!query) return;
    
    // Show loading indicator
    showLoading(true);
    
    // Search across all data sources
    const results = searchAllData(query);
    
    // Update current data and render
    dataStore.currentSource = 'search_results';
    dataStore.currentData = results;
    
    renderData();
    
    // Update search result info
    const resultsContainer = document.getElementById('resultsContainer');
    const resultsInfo = document.createElement('div');
    resultsInfo.className = 'search-results-info';
    resultsInfo.innerHTML = `
        <h3>Search Results: ${results.length} items found for "${query}"</h3>
        <button id="clearSearch" class="btn btn-outline-secondary">Clear Search</button>
    `;
    
    resultsContainer.insertBefore(resultsInfo, resultsContainer.firstChild);
    
    // Set up clear search button
    document.getElementById('clearSearch').addEventListener('click', () => {
        searchInput.value = '';
        if (dataStore.currentSource === 'search_results') {
            // Go back to no selection
            dataStore.currentSource = null;
            dataStore.currentData = null;
            renderData();
        }
    });
    
    // Hide loading indicator
    showLoading(false);
    
    // Ask AI for insights if assistant is open
    if (document.querySelector('.ai-assistant').classList.contains('open')) {
        const aiInput = document.getElementById('assistantInput');
        aiInput.value = `What insights can you provide about my search for "${query}"?`;
        sendMessageToAI();
    }
}

// Search all data sources for query
function searchAllData(query) {
    const results = [];
    
    // Search in each data source
    for (const source in dataStore) {
        if (
            source !== 'currentSource' && 
            source !== 'currentData' && 
            source !== 'currentView' &&
            source !== 'selectedItem'
        ) {
            const sourceData = dataStore[source];
            
            if (Array.isArray(sourceData)) {
                // Search through array items
                const sourceResults = sourceData.filter(item => {
                    return searchInObject(item, query);
                }).map(item => ({
                    ...item,
                    _source: source
                }));
                
                results.push(...sourceResults);
            } else if (sourceData && typeof sourceData === 'object') {
                // Search through object properties
                for (const key in sourceData) {
                    const item = sourceData[key];
                    if (
                        key.toLowerCase().includes(query) || 
                        (typeof item === 'object' && searchInObject(item, query))
                    ) {
                        results.push({
                            key,
                            value: item,
                            _source: source
                        });
                    }
                }
            }
        }
    }
    
    return results;
}

// Recursively search in an object for query
function searchInObject(obj, query) {
    for (const key in obj) {
        const value = obj[key];
        
        if (typeof value === 'string' && value.toLowerCase().includes(query)) {
            return true;
        } else if (typeof value === 'number' && String(value).includes(query)) {
            return true;
        } else if (typeof value === 'object' && value !== null) {
            if (searchInObject(value, query)) {
                return true;
            }
        }
    }
    
    return Object.keys(obj).some(key => key.toLowerCase().includes(query));
}

// Save the current query or view
function saveCurrentQuery() {
    const searchInput = document.getElementById('searchInput');
    const query = searchInput.value.trim();
    
    const savedQueries = document.getElementById('savedQueries');
    const queryItem = document.createElement('li');
    
    const queryName = prompt('Name this query:', query || dataStore.currentSource);
    
    if (!queryName) return;
    
    queryItem.textContent = queryName;
    queryItem.setAttribute('data-query', query);
    queryItem.setAttribute('data-source', dataStore.currentSource);
    
    savedQueries.appendChild(queryItem);
    
    // Set up click event
    queryItem.addEventListener('click', () => {
        const savedQuery = queryItem.getAttribute('data-query');
        const savedSource = queryItem.getAttribute('data-source');
        
        if (savedQuery) {
            searchInput.value = savedQuery;
            performSearch();
        } else if (savedSource) {
            selectDataSource(savedSource);
        }
    });
    
    showNotification('Query saved successfully', 'success');
}

// Set the current view type
function setView(viewType) {
    // Update active class on buttons
    document.querySelectorAll('.view-controls button').forEach(button => {
        button.classList.remove('active');
    });
    document.getElementById(`${viewType}View`).classList.add('active');
    
    // Set current view and re-render
    dataStore.currentView = viewType;
    renderData();
}

// Format property value for display
function formatPropertyValue(value) {
    if (value === null || value === undefined) {
        return '-';
    } else if (typeof value === 'object') {
        if (Array.isArray(value)) {
            return `[Array: ${value.length}]`;
        } else {
            return '{Object}';
        }
    } else if (typeof value === 'boolean') {
        return value ? '✓' : '✗';
    } else {
        return String(value);
    }
}

// Format detailed value display
function formatDetailValue(value) {
    if (value === null || value === undefined) {
        return '-';
    } else if (typeof value === 'object') {
        if (Array.isArray(value)) {
            if (value.length === 0) return '[]';
            
            return `
                <div class="array-preview">
                    <div class="array-count">[Array: ${value.length} items]</div>
                    <div class="array-items">
                        ${value.map((item, i) => `
                            <div class="array-item">
                                <div class="item-index">${i}:</div>
                                <div class="item-value">${
                                    typeof item === 'object' 
                                        ? JSON.stringify(item, null, 2)
                                        : String(item)
                                }</div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        } else {
            return `<pre class="json-preview">${JSON.stringify(value, null, 2)}</pre>`;
        }
    } else if (typeof value === 'boolean') {
        return value ? '✓ True' : '✗ False';
    } else {
        return String(value);
    }
}

// Show loading indicator
function showLoading(isLoading) {
    const resultsContainer = document.getElementById('resultsContainer');
    
    if (isLoading) {
        resultsContainer.innerHTML = `
            <div class="loading">
                <div class="loading-spinner"></div>
            </div>
        `;
    }
}

// Show notification
function showNotification(message, type = 'info') {
    // Create notification element if it doesn't exist
    let notificationContainer = document.querySelector('.notification-container');
    
    if (!notificationContainer) {
        notificationContainer = document.createElement('div');
        notificationContainer.className = 'notification-container';
        document.body.appendChild(notificationContainer);
    }
    
    // Create notification
    const notification = document.createElement('div');
    notification.className = `notification ${type}`;
    notification.innerHTML = `
        <div class="notification-content">
            <i class="bi ${getNotificationIcon(type)}"></i>
            <span>${message}</span>
        </div>
        <button class="notification-close"><i class="bi bi-x"></i></button>
    `;
    
    // Add to container
    notificationContainer.appendChild(notification);
    
    // Set up close button
    notification.querySelector('.notification-close').addEventListener('click', () => {
        notification.classList.add('fade-out');
        setTimeout(() => {
            notification.remove();
        }, 300);
    });
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        notification.classList.add('fade-out');
        setTimeout(() => {
            notification.remove();
        }, 300);
    }, 5000);
}

// Get icon for notification type
function getNotificationIcon(type) {
    switch (type) {
        case 'success':
            return 'bi-check-circle';
        case 'error':
            return 'bi-exclamation-triangle';
        case 'warning':
            return 'bi-exclamation-circle';
        default:
            return 'bi-info-circle';
    }
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', initApp);