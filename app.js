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

// Make dataStore globally accessible to fix the reference error in npcRenderer.js
window.dataStore = dataStore;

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
        // Enhanced analysis for pickpocket items
        if (dataSource === 'pickpocketdefs' && item._id) {
            try {
                const prompt = `
Analyze this pickpocketing target data from an RPG game and suggest optimal strategies:
${JSON.stringify(item)}

Consider:
1. Required crime level vs potential rewards
2. Risk/reward ratio (stun damage vs loot value)
3. Tips for optimizing pickpocketing this target
4. Comparison to other similar level targets if relevant
5. Any rare loot worth targeting
`;
                
                const completion = await websim.chat.completions.create({
                    messages: [
                        {
                            role: "system",
                            content: `You are a game strategy advisor specializing in RPG mechanics. Provide specific, actionable advice for pickpocketing in games, focusing on efficiency, risk management, and optimal progression. Format your response with clear headings and bullet points.`
                        },
                        {
                            role: "user",
                            content: prompt
                        }
                    ]
                });
                
                return completion.content;
            } catch (error) {
                console.error("Error suggesting pickpocket strategies:", error);
                return "Sorry, I couldn't generate strategies for this item. Please try with a different item.";
            }
        }
        
        // For other data types, use the original logic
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

// Make aiAssistant globally accessible
window.aiAssistant = aiAssistant;

// Import the spell renderer module
import { initSpellRenderer, renderSpells } from './spellRenderer.js';

// Import the NPC renderer module
import { initNpcRenderer, renderNpcs } from './npcRenderer.js';

// Import the new loot renderer module
import { initLootRenderer, renderLootTables } from './lootRenderer.js';

// Import the new shop renderer module
import { initShopRenderer, renderShops } from './shopRenderer.js';

// Add new utility function
function formatPercentage(value, precision = 4) {
    // Convert to percentage by multiplying by 100
    const percentage = value * 100;
    
    // Determine appropriate precision based on value size
    if (percentage < 0.01) {
        return percentage.toFixed(precision) + '%';
    } else if (percentage < 0.1) {
        return percentage.toFixed(3) + '%';
    } else if (percentage < 1) {
        return percentage.toFixed(2) + '%';
    } else {
        return percentage.toFixed(1) + '%';
    }
}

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
        
        // Initialize renderers
        initNpcRenderer();
        initSpellRenderer();
        initLootRenderer();
        initShopRenderer();
    } catch (error) {
        console.error("Failed to initialize app:", error);
        showNotification("Failed to load application data. Please refresh the page.", "error");
    }
}

// Set up event listeners
function setupEventListeners() {
    // Initialize the spell renderer
    initSpellRenderer();
    
    // Sidebar toggle
    document.getElementById('toggleSidebar').addEventListener('click', () => {
        document.querySelector('.sidebar').classList.toggle('collapsed');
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
    
    // Show mapView button only for specialcoordinatesdefs
    if (source === 'specialcoordinatesdefs') {
        document.getElementById('mapView').style.display = 'inline-block';
        // Auto-switch to map view for coordinates
        setView('map');
    } else {
        document.getElementById('mapView').style.display = 'none';
        // Switch to table view for other data types
        if (dataStore.currentView === 'map') {
            setView('table');
        } else {
            renderData();
        }
    }
    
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
    
    // Special handling for quest data
    if (dataStore.currentSource === 'questdefs') {
        renderQuestView(data, resultsContainer);
        return;
    }
    
    // Special handling for spell data
    if (dataStore.currentSource === 'spelldefs') {
        renderSpells(data, resultsContainer);
        return;
    }
    
    // Special handling for NPC data
    if (dataStore.currentSource === 'npcentitydefs') {
        renderNpcView(data, resultsContainer);
        return;
    }
    
    // Special handling for pickpocket data
    if (dataStore.currentSource === 'pickpocketdefs' && data.pickpocketing) {
        renderPickpocketView(data, resultsContainer);
        return;
    }
    
    // Special handling for world entity loot data
    if (dataStore.currentSource === 'worldentitylootdefs') {
        renderWorldEntityLootView(data, resultsContainer);
        return;
    }
    
    // Special handling for NPC loot tables
    if (dataStore.currentSource === 'npcloot') {
        renderLootTables(data, resultsContainer);
        return;
    }
    
    // Special handling for shop data
    if (dataStore.currentSource === 'shopdefs') {
        renderShops(data, resultsContainer);
        return;
    }
    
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
        case 'map':
            renderMapView(data, resultsContainer);
            break;
    }
}

// Render the treasure map coordinates on a canvas
function renderMapView(data, container) {
    if (!data || !data.treasureMapCoordinates) {
        container.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-exclamation-triangle"></i>
                <h3>Map data not available</h3>
                <p>This data source does not contain mappable coordinates.</p>
            </div>
        `;
        return;
    }
    
    // Create map interface with iframe
    const mapInterface = document.createElement('div');
    mapInterface.className = 'map-interface';
    
    // Get all treasure map coordinates to potentially mark on map
    const allCoordinates = [];
    const mapTypes = {};
    
    for (const mapName in data.treasureMapCoordinates) {
        if (data.treasureMapCoordinates.hasOwnProperty(mapName)) {
            const mapCoords = data.treasureMapCoordinates[mapName];
            mapTypes[mapName] = true;
            allCoordinates.push(...mapCoords);
        }
    }
    
    // Create map controls
    const mapControls = document.createElement('div');
    mapControls.className = 'map-controls';
    mapControls.innerHTML = `
        <div class="map-selector">
            <h3>HighSpell World Map</h3>
            <span class="map-info">Treasure locations: ${allCoordinates.length}</span>
        </div>
        <div class="map-filters">
            ${Object.keys(mapTypes).map(mapType => `
                <button class="btn btn-sm btn-outline-primary map-type-toggle active" data-map-type="${mapType}">
                    ${formatMapTypeName(mapType)} <span class="coords-count">(${data.treasureMapCoordinates[mapType].length})</span>
                </button>
            `).join('')}
        </div>
    `;
    
    // Create iframe container
    const mapContainer = document.createElement('div');
    mapContainer.className = 'map-iframe-container';
    mapContainer.innerHTML = `
        <iframe id="highspellMap" src="https://highspellmap.neocities.org/map" 
            frameborder="0" allowfullscreen></iframe>
    `;
    
    // Add elements to interface
    mapInterface.appendChild(mapControls);
    mapInterface.appendChild(mapContainer);
    container.appendChild(mapInterface);
    
    // Set up event listeners for map toggles
    setTimeout(() => {
        const mapToggles = container.querySelectorAll('.map-type-toggle');
        mapToggles.forEach(toggle => {
            toggle.addEventListener('click', () => {
                toggle.classList.toggle('active');
                updateMapMarkers(container, data);
            });
        });
        
        // Add event listener for iframe load
        const iframe = document.getElementById('highspellMap');
        if (iframe) {
            iframe.addEventListener('load', () => {
                // Add markers after the iframe loads
                setTimeout(() => updateMapMarkers(container, data), 1000);
            });
        }
    }, 100);
}

// Format map type name for display
function formatMapTypeName(mapType) {
    // Convert treasureMap1 to "Map Level 1"
    const level = mapType.replace('treasureMap', '');
    return `Map Level ${level}`;
}

// Update map markers based on active toggles
function updateMapMarkers(container, data) {
    try {
        const iframe = document.getElementById('highspellMap');
        if (!iframe || !iframe.contentWindow) return;
        
        // Wait for iframe to fully load
        if (!iframe.contentDocument || !iframe.contentDocument.getElementById('map')) {
            setTimeout(() => updateMapMarkers(container, data), 500);
            return;
        }

        // Get active map types
        const activeToggles = container.querySelectorAll('.map-type-toggle.active');
        const activeMapTypes = Array.from(activeToggles).map(toggle => 
            toggle.getAttribute('data-map-type')
        );
        
        // Remove existing markers
        const existingMarkers = iframe.contentDocument.querySelectorAll('.treasure-marker');
        existingMarkers.forEach(marker => marker.remove());
        
        // If no active map types, return
        if (activeMapTypes.length === 0) return;
        
        // Get coordinates for active map types
        const visibleCoordinates = [];
        activeMapTypes.forEach(mapType => {
            if (data.treasureMapCoordinates[mapType]) {
                data.treasureMapCoordinates[mapType].forEach(coord => {
                    visibleCoordinates.push({
                        ...coord,
                        mapType
                    });
                });
            }
        });
        
        // Add markers to the map
        const mapContainer = iframe.contentDocument.getElementById('map');
        if (!mapContainer) return;
        
        // Get the Leaflet map instance from the iframe
        const leafletMap = iframe.contentWindow.map;
        if (!leafletMap) return;
        
        visibleCoordinates.forEach(coord => {
            // Create a marker
            const marker = document.createElement('div');
            marker.className = `treasure-marker treasure-level-${coord.level} map-${coord.mapType.replace('treasureMap', '')}`;
            marker.style.position = 'absolute';
            
            // Convert game coordinates to Leaflet map coordinates using the map's projection
            const point = leafletMap.project([0, 0], leafletMap.getZoom());
            // Apply scaling and offset - tuned for the HighSpell coordinate system
            const scale = 1;  // Scale factor 
            const pixelX = point.x + (coord.x * scale);
            const pixelY = point.y - (coord.y * scale);
            
            marker.style.left = `${pixelX}px`;
            marker.style.top = `${pixelY}px`;
            marker.style.width = '12px';
            marker.style.height = '12px';
            marker.style.borderRadius = '50%';
            marker.style.backgroundColor = getMarkerColor(coord.level);
            marker.style.border = '2px solid black';
            marker.style.zIndex = '1000';
            marker.style.pointerEvents = 'auto';
            marker.style.cursor = 'pointer';
            
            // Add tooltip
            marker.title = `Treasure: X: ${coord.x}, Y: ${coord.y}, Level: ${coord.level}`;
            
            // Add click event
            marker.addEventListener('click', () => {
                alert(`Treasure location: X: ${coord.x}, Y: ${coord.y}, Level: ${coord.level}`);
            });
            
            // Add marker to map
            mapContainer.appendChild(marker);
        });
        
    } catch (error) {
        console.error('Error updating map markers:', error);
    }
}

// Get marker color based on level
function getMarkerColor(level) {
    switch (level) {
        case 0: return '#4CAF50'; // Green
        case 1: return '#FFC107'; // Yellow
        case 2: return '#FF5722'; // Orange
        case 3: return '#F44336'; // Red
        default: return '#2196F3'; // Blue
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
    // Special handling for pickpocket data
    if (dataStore.currentSource === 'pickpocketdefs' && data.pickpocketing) {
        container.innerHTML = `
            <h3>Pickpocket Progression Chart</h3>
            <p>This chart shows the required crime level and XP rewards for each pickpocketing target.</p>
            <div class="chart-container" style="height: 500px;">
                <!-- Chart will be inserted here -->
            </div>
        `;
        
        const chartContainer = container.querySelector('.chart-container');
        generatePickpocketProgressChart(chartContainer);
        return;
    }
    
    // For other data types, use the original logic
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

// Format property values for display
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

// Show item details
function showItemDetails(item) {
    const detailsPanel = document.getElementById('dataDetails');
    detailsPanel.classList.add('open');
    
    // Special handling for world entity loot
    if (dataStore.currentSource === 'worldentitylootdefs') {
        renderWorldEntityLootDetails(item, detailsPanel);
        return;
    }
    
    // Original formatting for other items
    let detailsHTML = `
        <div class="details-header">
            <h3>Item Details</h3>
            <button id="closeDetails" class="btn btn-sm btn-outline-secondary">
                <i class="bi bi-x-lg"></i>
            </button>
        </div>
        <div class="details-content">
    `;
    
    // Add each property to the details panel
    for (const [key, value] of Object.entries(item)) {
        detailsHTML += `
            <div class="detail-item">
                <div class="detail-key">${key}</div>
                <div class="detail-value">${formatDetailValue(value)}</div>
            </div>
        `;
    }
    
    // Add AI analysis button if assistant is available
    detailsHTML += `
        <div class="details-actions mt-3">
            <button id="analyzeItem" class="btn btn-primary">
                <i class="bi bi-robot"></i> Get AI Insights
            </button>
        </div>
    `;
    
    detailsHTML += `</div>`;
    
    detailsPanel.innerHTML = detailsHTML;
    
    // Set up close button event
    document.getElementById('closeDetails').addEventListener('click', () => {
        detailsPanel.classList.remove('open');
    });
    
    // Set up AI analysis event
    document.getElementById('analyzeItem').addEventListener('click', async () => {
        const analyzeBtn = document.getElementById('analyzeItem');
        analyzeBtn.disabled = true;
        analyzeBtn.innerHTML = `<i class="bi bi-hourglass-split"></i> Analyzing...`;
        
        try {
            const aiAssistant = window.aiAssistant;
            const insights = await aiAssistant.suggestStrategies(dataStore.currentSource, item);
            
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
            analyzeBtn.innerHTML = `<i class="bi bi-exclamation-triangle"></i> Error analyzing item`;
            setTimeout(() => {
                analyzeBtn.disabled = false;
                analyzeBtn.innerHTML = `<i class="bi bi-robot"></i> Get AI Insights`;
            }, 2000);
        }
    });
    
    // Store the selected item
    dataStore.selectedItem = item;
}

// Make showItemDetails globally accessible
window.showItemDetails = showItemDetails;

// Format detail values for display
function formatDetailValue(value) {
    if (value === null || value === undefined) {
        return '<span class="null-value">null</span>';
    } else if (typeof value === 'object') {
        if (Array.isArray(value)) {
            if (value.length === 0) {
                return '<span class="empty-array">[]</span>';
            }
            
            return `<div class="array-value">
                <div class="array-header">[Array: ${value.length}]</div>
                <div class="array-items">
                    ${value.map((item, index) => `
                        <div class="array-item">
                            <div class="array-index">${index}:</div>
                            <div class="array-item-value">${formatDetailValue(item)}</div>
                        </div>
                    `).join('')}
                </div>
            </div>`;
        } else {
            const entries = Object.entries(value);
            if (entries.length === 0) {
                return '<span class="empty-object">{}</span>';
            }
            
            return `<div class="object-value">
                <div class="object-header">{Object}</div>
                <div class="object-properties">
                    ${entries.map(([key, val]) => `
                        <div class="object-property">
                            <div class="object-key">${key}:</div>
                            <div class="object-property-value">${formatDetailValue(val)}</div>
                        </div>
                    `).join('')}
                </div>
            </div>`;
        }
    } else if (typeof value === 'boolean') {
        return `<span class="boolean-value ${value ? 'true' : 'false'}">${value}</span>`;
    } else if (typeof value === 'string') {
        // Check if it's a JSON string and try to format it
        try {
            const parsedJson = JSON.parse(value);
            if (typeof parsedJson === 'object') {
                return formatDetailValue(parsedJson);
            }
            return `<span class="string-value">"${value}"</span>`;
        } catch (e) {
            return `<span class="string-value">"${value}"</span>`;
        }
    } else {
        return `<span class="primitive-value">${value}</span>`;
    }
}

// Show notifications
function showNotification(message, type = 'info') {
    // Create notification container if it doesn't exist
    let container = document.querySelector('.notification-container');
    if (!container) {
        container = document.createElement('div');
        container.className = 'notification-container';
        document.body.appendChild(container);
    }
    
    // Create notification element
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
    
    // Add notification to container
    container.appendChild(notification);
    
    // Set up close button
    notification.querySelector('.notification-close').addEventListener('click', () => {
        notification.classList.add('fade-out');
        setTimeout(() => {
            notification.remove();
        }, 300);
    });
    
    // Auto-remove after 5 seconds
    setTimeout(() => {
        if (notification.parentNode) {
            notification.classList.add('fade-out');
            setTimeout(() => {
                notification.remove();
            }, 300);
        }
    }, 5000);
}

// Make showNotification globally accessible
window.showNotification = showNotification;

// Get appropriate icon for notification type
function getNotificationIcon(type) {
    switch (type) {
        case 'success': return 'bi-check-circle-fill';
        case 'error': return 'bi-exclamation-triangle-fill';
        case 'warning': return 'bi-exclamation-circle-fill';
        default: return 'bi-info-circle-fill';
    }
}

// Toggle AI Assistant
function toggleAIAssistant() {
    const assistant = document.getElementById('aiAssistant');
    assistant.classList.toggle('open');
    
    // If opening the assistant and we have a current data source, get insights
    if (assistant.classList.contains('open') && dataStore.currentSource) {
        getDataInsights(dataStore.currentSource);
    }
}

// Search functionality
async function performSearch() {
    const searchInput = document.getElementById('searchInput');
    const query = searchInput.value.trim();
    
    if (!query) {
        showNotification('Please enter a search query', 'warning');
        return;
    }
    
    showLoading(true);
    
    try {
        // First, try simple string matching across all data sources
        const results = searchAllData(query);
        
        if (results.length > 0) {
            // Display results
            displaySearchResults(results, query);
        } else {
            // If no results found, ask AI for help
            await aiSearchAssistance(query);
        }
    } catch (error) {
        console.error('Search error:', error);
        showNotification('Error performing search', 'error');
    } finally {
        showLoading(false);
    }
}

// Search across all data sources
function searchAllData(query) {
    const results = [];
    const lowercaseQuery = query.toLowerCase();
    
    // Search each data source
    for (const source in dataStore) {
        if (source === 'currentSource' || source === 'currentData' || source === 'currentView' || source === 'selectedItem') {
            continue;
        }
        
        const data = dataStore[source];
        if (!data) continue;
        
        // For array data, search each item
        if (Array.isArray(data)) {
            data.forEach((item, index) => {
                if (matchesQuery(item, lowercaseQuery)) {
                    results.push({
                        source,
                        item,
                        index
                    });
                }
            });
        } 
        // For object data, search differently
        else if (typeof data === 'object') {
            for (const key in data) {
                const item = data[key];
                if (matchesQuery({ key, value: item }, lowercaseQuery)) {
                    results.push({
                        source,
                        item: { key, value: item },
                        index: key
                    });
                }
            }
        }
    }
    
    return results;
}

// Check if an item matches the query
function matchesQuery(item, query) {
    // Check all string properties for matches
    for (const key in item) {
        const value = item[key];
        
        if (typeof value === 'string' && value.toLowerCase().includes(query)) {
            return true;
        } else if (typeof value === 'number' && String(value).includes(query)) {
            return true;
        } else if (typeof key === 'string' && key.toLowerCase().includes(query)) {
            return true;
        }
        
        // Also check nested objects, but only one level deep
        if (value && typeof value === 'object') {
            for (const subKey in value) {
                const subValue = value[subKey];
                
                if (typeof subValue === 'string' && subValue.toLowerCase().includes(query)) {
                    return true;
                } else if (typeof subValue === 'number' && String(subValue).includes(query)) {
                    return true;
                } else if (typeof subKey === 'string' && subKey.toLowerCase().includes(query)) {
                    return true;
                }
            }
        }
    }
    
    return false;
}

// Display search results
function displaySearchResults(results, query) {
    const resultsContainer = document.getElementById('resultsContainer');
    
    // Sort results by relevance (source type)
    const sourceOrder = [
        'npcentitydefs', 'questdefs', 'spelldefs', 'shopdef', 
        'pickpocketdefs', 'worldentitylootdefs', 'npcloot', 
        'specialcoordinatesdefs'
    ];
    
    results.sort((a, b) => {
        return sourceOrder.indexOf(a.source) - sourceOrder.indexOf(b.source);
    });
    
    // Create results HTML
    let html = `
        <div class="search-results">
            <h3>Search Results for "${query}"</h3>
            <p>${results.length} results found</p>
            <div class="results-list">
    `;
    
    results.forEach(result => {
        // Get a title for the result
        let title = result.item.name || result.item.desc || result.item._id || result.item.key || `Item ${result.index}`;
        
        html += `
            <div class="search-result-item" data-source="${result.source}" data-index="${result.index}">
                <div class="result-header">
                    <h4>${title}</h4>
                    <span class="result-source">${formatSourceName(result.source)}</span>
                </div>
                <div class="result-preview">
                    ${generateResultPreview(result.item, query)}
                </div>
                <button class="btn btn-sm btn-outline-primary view-result">
                    <i class="bi bi-eye"></i> View Details
                </button>
            </div>
        `;
    });
    
    html += `
            </div>
        </div>
    `;
    
    resultsContainer.innerHTML = html;
    
    // Add event listeners to result items
    document.querySelectorAll('.view-result').forEach(button => {
        button.addEventListener('click', (e) => {
            const resultItem = e.target.closest('.search-result-item');
            const source = resultItem.getAttribute('data-source');
            const index = resultItem.getAttribute('data-index');
            
            // Select the data source and item
            selectDataSource(source);
            
            // Find and show the item details
            const item = Array.isArray(dataStore[source]) 
                ? dataStore[source][index] 
                : { key: index, value: dataStore[source][index] };
            
            showItemDetails(item);
        });
    });
}

// Generate a preview of the search result
function generateResultPreview(item, query) {
    // Convert item to a flattened list of key-value pairs
    const properties = [];
    
    for (const key in item) {
        const value = item[key];
        
        if (typeof value !== 'object' || value === null) {
            properties.push({ key, value });
        } else if (Array.isArray(value)) {
            properties.push({ key, value: `[Array: ${value.length}]` });
        } else {
            properties.push({ key, value: '{Object}' });
        }
    }
    
    // Sort properties by whether they match the query
    const lowercaseQuery = query.toLowerCase();
    properties.sort((a, b) => {
        const aMatches = String(a.key).toLowerCase().includes(lowercaseQuery) || 
                        String(a.value).toLowerCase().includes(lowercaseQuery);
        const bMatches = String(b.key).toLowerCase().includes(lowercaseQuery) || 
                        String(b.value).toLowerCase().includes(lowercaseQuery);
        
        if (aMatches && !bMatches) return -1;
        if (!aMatches && bMatches) return 1;
        return 0;
    });
    
    // Create preview HTML with highlighting
    let html = '<div class="property-list">';
    
    // Show at most 3 properties
    const previewProperties = properties.slice(0, 3);
    
    previewProperties.forEach(prop => {
        const keyHtml = highlightText(String(prop.key), lowercaseQuery);
        const valueHtml = highlightText(String(prop.value), lowercaseQuery);
        
        html += `
            <div class="property">
                <div class="property-key">${keyHtml}:</div>
                <div class="property-value">${valueHtml}</div>
            </div>
        `;
    });
    
    if (properties.length > 3) {
        html += `<div class="more-properties">+${properties.length - 3} more properties</div>`;
    }
    
    html += '</div>';
    return html;
}

// Highlight matching text
function highlightText(text, query) {
    if (!query) return text;
    
    const regex = new RegExp(`(${query.replace(/[-/\\^$*+?.()|[\]{}]/g, '\\$&')})`, 'gi');
    return text.replace(regex, '<span class="highlight">$1</span>');
}

// Format source name for display
function formatSourceName(source) {
    return source
        .replace('defs', '')
        .replace(/([A-Z])/g, ' $1')
        .replace(/^./, str => str.toUpperCase());
}

// Use AI to help with search
async function aiSearchAssistance(query) {
    const resultsContainer = document.getElementById('resultsContainer');
    
    resultsContainer.innerHTML = `
        <div class="ai-search-results">
            <h3>Search Results for "${query}"</h3>
            <p class="loading-message">
                <i class="bi bi-robot"></i> AI is analyzing your query
                <span class="loading-dots">
                    <span>.</span><span>.</span><span>.</span>
                </span>
            </p>
        </div>
    `;
    
    try {
        const aiResponse = await aiAssistant.processQuery(
            `User is searching for "${query}" in the game data. Suggest data sources to explore and explain what they might be looking for. Keep your response brief and focused on helping them navigate the data.`
        );
        
        resultsContainer.innerHTML = `
            <div class="ai-search-results">
                <h3>Search Results for "${query}"</h3>
                <p>No exact matches found, but AI can help:</p>
                <div class="ai-suggestion">
                    <div class="ai-response">
                        ${marked.parse(aiResponse)}
                    </div>
                    <div class="ai-actions">
                        <button id="openAssistant" class="btn btn-primary">
                            <i class="bi bi-chat-dots"></i> Continue with AI Assistant
                        </button>
                    </div>
                </div>
            </div>
        `;
        
        document.getElementById('openAssistant').addEventListener('click', () => {
            // Open AI assistant and populate with the current query
            toggleAIAssistant();
            document.getElementById('assistantInput').value = query;
            sendMessageToAI();
        });
        
    } catch (error) {
        console.error('AI search assistance error:', error);
        resultsContainer.innerHTML = `
            <div class="ai-search-results">
                <h3>Search Results for "${query}"</h3>
                <p>No results found and AI assistance failed. Try a different search term.</p>
            </div>
        `;
    }
}

// Send message to AI assistant
async function sendMessageToAI() {
    const input = document.getElementById('assistantInput');
    const message = input.value.trim();
    
    if (!message || aiAssistant.isProcessing) return;
    
    // Clear input
    input.value = '';
    
    // Add user message to the chat
    const chatMessages = document.getElementById('chatMessages');
    const userMessageElem = document.createElement('div');
    userMessageElem.className = 'message user-message';
    userMessageElem.innerHTML = `<div class="message-content">${message}</div>`;
    chatMessages.appendChild(userMessageElem);
    
    // Add loading message
    const aiMessageElem = document.createElement('div');
    aiMessageElem.className = 'message ai-message';
    aiMessageElem.innerHTML = `
        <div class="message-content">
            <div class="loading-message">
                <span class="loading-dots">
                    <span>.</span><span>.</span><span>.</span>
                </span>
            </div>
        </div>
    `;
    chatMessages.appendChild(aiMessageElem);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    
    try {
        // Process the message
        const response = await aiAssistant.processQuery(message);
        
        // Update AI message with response
        aiMessageElem.innerHTML = `<div class="message-content">${marked.parse(response)}</div>`;
    } catch (error) {
        console.error('Error processing message:', error);
        aiMessageElem.innerHTML = `
            <div class="message-content">
                <p>Sorry, I encountered an error processing your request. Please try again.</p>
            </div>
        `;
    }
    
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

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

// Update the saved queries list
function updateSavedQueriesList() {
    const savedQueriesList = document.getElementById('savedQueries');
    savedQueriesList.innerHTML = '';
    
    // Get saved queries from localStorage
    const savedQueries = JSON.parse(localStorage.getItem('savedQueries') || '[]');
    
    if (savedQueries.length === 0) {
        savedQueriesList.innerHTML = '<li class="no-queries">No saved queries</li>';
        return;
    }
    
    // Add each query to the list
    savedQueries.forEach((query, index) => {
        const li = document.createElement('li');
        li.setAttribute('data-index', index);
        li.innerHTML = `
            <span class="query-name">${query.name}</span>
            <button class="delete-query btn btn-sm">
                <i class="bi bi-trash"></i>
            </button>
        `;
        
        // Add event listener to load the query
        li.addEventListener('click', (e) => {
            if (!e.target.closest('.delete-query')) {
                const index = parseInt(e.currentTarget.getAttribute('data-index'));
                loadSavedQuery(index);
            }
        });
        
        // Add event listener to delete button
        li.querySelector('.delete-query').addEventListener('click', (e) => {
            e.stopPropagation();
            const index = parseInt(li.getAttribute('data-index'));
            deleteSavedQuery(index);
        });
        
        savedQueriesList.appendChild(li);
    });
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
    
    showNotification(`Loaded query "${query.name}"`, 'success');
}

// Delete a saved query
function deleteSavedQuery(index) {
    const savedQueries = JSON.parse(localStorage.getItem('savedQueries') || '[]');
    const queryName = savedQueries[index]?.name;
    
    if (!queryName) return;
    
    // Confirm deletion
    if (!confirm(`Are you sure you want to delete "${queryName}"?`)) {
        return;
    }
    
    // Remove the query
    savedQueries.splice(index, 1);
    
    // Save back to localStorage
    localStorage.setItem('savedQueries', JSON.stringify(savedQueries));
    
    // Update the list
    updateSavedQueriesList();
    
    showNotification(`Query "${queryName}" deleted`, 'success');
}

// Render pickpocket view
function renderPickpocketView(data, container) {
    // Ensure we're working with the right data structure
    if (!data.pickpocketing || !Array.isArray(data.pickpocketing)) {
        container.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-exclamation-triangle"></i>
                <h3>Invalid pickpocket data format</h3>
                <p>The selected data source is not in the expected pickpocket format.</p>
            </div>
        `;
        return;
    }
    
    const pickpocketData = data.pickpocketing;
    
    // Also get picklock chests from world entity loot
    let picklockChests = [];
    if (dataStore.worldentitylootdefs && Array.isArray(dataStore.worldentitylootdefs)) {
        picklockChests = dataStore.worldentitylootdefs.filter(entity => 
            entity.desc && entity.desc.toLowerCase().includes('picklock')
        );
    }
    
    // Create filter controls
    const filterControls = document.createElement('div');
    filterControls.className = 'filter-options';
    filterControls.innerHTML = `
        <div class="filter-group">
            <span class="filter-label">Type:</span>
            <select id="crimeTypeFilter" class="form-control form-control-sm">
                <option value="all">All Crime Types</option>
                <option value="pickpocket">Pickpocketing</option>
                <option value="picklock">Picklock Chests</option>
            </select>
        </div>
        <div class="filter-group">
            <span class="filter-label">Sort by:</span>
            <select id="sortPickpocket" class="form-control form-control-sm">
                <option value="level">Crime Level (Low to High)</option>
                <option value="level-desc">Crime Level (High to Low)</option>
                <option value="xp">XP Reward (Low to High)</option>
                <option value="xp-desc">XP Reward (High to Low)</option>
                <option value="success">Success Rate (Low to High)</option>
                <option value="success-desc">Success Rate (High to Low)</option>
            </select>
        </div>
        <div class="filter-group">
            <span class="filter-label">Min. Crime Level:</span>
            <input type="number" id="minLevel" min="1" max="100" class="form-control form-control-sm" style="width: 70px;">
        </div>
        <button id="applyPickpocketFilters" class="btn btn-sm btn-primary">Apply</button>
        <button id="resetPickpocketFilters" class="btn btn-sm btn-outline-secondary">Reset</button>
    `;
    
    container.appendChild(filterControls);
    
    // Create container for pickpocket cards
    const pickpocketView = document.createElement('div');
    pickpocketView.className = 'pickpocket-view';
    container.appendChild(pickpocketView);
    
    // Create container for picklock chests
    const picklockView = document.createElement('div');
    picklockView.className = 'pickpocket-view';
    picklockView.style.display = 'none'; // Initially hidden
    container.appendChild(picklockView);
    
    // Render pickpocket cards
    renderPickpocketCards(pickpocketData, pickpocketView);
    
    // Render picklock chest cards
    if (picklockChests.length > 0) {
        // Add section header for picklock chests
        const picklockHeader = document.createElement('div');
        picklockHeader.className = 'section-header';
        picklockHeader.innerHTML = `<h3><i class="bi bi-key-fill"></i> Picklock Chests</h3>`;
        picklockView.appendChild(picklockHeader);
        
        // Render picklock chests using modified world entity renderer
        renderPicklockChests(picklockChests, picklockView);
    } else {
        picklockView.innerHTML = `
            <div class="section-header">
                <h3><i class="bi bi-key-fill"></i> Picklock Chests</h3>
            </div>
            <div class="placeholder-message">
                <p>No picklock chests available in the data</p>
            </div>
        `;
    }
    
    // Set up event listeners for filters
    document.getElementById('applyPickpocketFilters').addEventListener('click', () => {
        applyPickpocketFilters(pickpocketData, picklockChests, pickpocketView, picklockView);
    });
    
    document.getElementById('resetPickpocketFilters').addEventListener('click', () => {
        document.getElementById('minLevel').value = '';
        document.getElementById('sortPickpocket').value = 'level';
        document.getElementById('crimeTypeFilter').value = 'all';
        
        // Show pickpocket view and render cards
        pickpocketView.style.display = 'block';
        picklockView.style.display = 'block';
        
        renderPickpocketCards(pickpocketData, pickpocketView);
        renderPicklockChests(picklockChests, picklockView);
    });
    
    // Set up event listener for type filter
    document.getElementById('crimeTypeFilter').addEventListener('change', (e) => {
        const crimeType = e.target.value;
        
        if (crimeType === 'all') {
            pickpocketView.style.display = 'block';
            picklockView.style.display = 'block';
        } else if (crimeType === 'pickpocket') {
            pickpocketView.style.display = 'block';
            picklockView.style.display = 'none';
        } else if (crimeType === 'picklock') {
            pickpocketView.style.display = 'none';
            picklockView.style.display = 'block';
        }
    });
}

/**
 * Render picklock chests from world entity loot data
 * @param {Array} picklockChests - Picklock chest entities
 * @param {HTMLElement} container - Container to render into
 */
function renderPicklockChests(picklockChests, container) {
    // Clear container except for the header
    const header = container.querySelector('.section-header');
    container.innerHTML = '';
    if (header) {
        container.appendChild(header);
    }
    
    picklockChests.forEach(entity => {
        // Get success rate as percentage
        const successRate = formatPercentage(entity.baseProbabilityOfSuccess);
        const maxSuccessRate = formatPercentage(entity.maxLvlProbabilityOfSuccess);
        const successRateWidth = Math.min(100, Math.round(entity.baseProbabilityOfSuccess * 100));
        
        // Determine difficulty class based on success rate
        let difficultyClass = 'difficulty-easy';
        if (entity.baseProbabilityOfSuccess <= 0.25) {
            difficultyClass = 'difficulty-hard';
        } else if (entity.baseProbabilityOfSuccess <= 0.5) {
            difficultyClass = 'difficulty-medium';
        }
        
        // Format respawn time
        const respawnTime = entity.respawnTicks > 0 
            ? `${entity.respawnTicks} ticks` 
            : 'No respawn';
        
        // Count total possible loot items
        const baseLootCount = entity.baseLoot ? entity.baseLoot.length : 0;
        const lootCount = entity.loot ? entity.loot.length : 0;
        const totalLoot = baseLootCount + lootCount;
        
        // Create the card
        const card = document.createElement('div');
        card.className = 'pickpocket-card';
        
        card.innerHTML = `
            <div class="pickpocket-header ${difficultyClass}">
                <div class="pickpocket-title">
                    <i class="bi bi-key-fill"></i>
                    <h4>${entity.desc}</h4>
                </div>
                <div class="pickpocket-level">
                    <i class="bi bi-shield-lock-fill"></i> Picklock
                </div>
            </div>
            <div class="pickpocket-details">
                <div class="pickpocket-stats">
                    <div class="stat-item">
                        <div class="stat-label">Success Chance</div>
                        <div class="stat-value">${successRate} - ${maxSuccessRate}</div>
                        <div class="probability-bar">
                            <div class="probability-fill" style="width: ${successRateWidth}%"></div>
                        </div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-label">Respawn Time</div>
                        <div class="stat-value">
                            <i class="bi bi-clock"></i> ${respawnTime}
                        </div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-label">Loot Chance on Respawn</div>
                        <div class="stat-value">${formatPercentage(entity.oddsOfHavingLootOnRespawn)}</div>
                        <div class="probability-bar">
                            <div class="probability-fill" style="width: ${Math.min(100, Math.round(entity.oddsOfHavingLootOnRespawn * 100))}%"></div>
                        </div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-label">Loot Items</div>
                        <div class="stat-value">${totalLoot} total items</div>
                    </div>
                </div>
                
                ${renderLootSection(entity.baseLoot, "Guaranteed Loot")}
                ${renderLootSection(entity.loot, "Possible Loot", 5)} <!-- Limited to 5 items -->
                
                <div class="picklock-actions mt-2 text-center">
                    <button class="btn btn-sm btn-primary view-full-picklock">
                        <i class="bi bi-eye"></i> View Complete Details
                    </button>
                </div>
            </div>
        `;
        
        // Add click handler to view complete details
        card.querySelector('.view-full-picklock').addEventListener('click', () => {
            renderWorldEntityLootDetails(entity, document.getElementById('dataDetails'));
        });
        
        container.appendChild(card);
    });
}

/**
 * Render loot section with optional item limit
 * @param {Array} loot - Loot items
 * @param {String} title - Section title
 * @param {Number} limit - Optional limit on number of items to show
 * @returns {String} - HTML for loot section
 */
function renderLootSection(loot, title, limit = Infinity) {
    if (!loot || loot.length === 0) {
        return `
            <div class="loot-section">
                <h5 class="loot-header">${title}</h5>
                <p class="no-loot-message">No ${title.toLowerCase()}</p>
            </div>
        `;
    }
    
    const displayItems = loot.slice(0, limit);
    const hasMore = loot.length > limit;
    
    return `
        <div class="loot-section">
            <h5 class="loot-header">${title}</h5>
            <div class="loot-items">
                ${displayItems.map(item => `
                    <div class="loot-item">
                        <div class="loot-name">
                            ${item.name || getItemName(item.itemId)} ${!item.name ? `(ID: ${item.itemId})` : ''}
                            ${item.isIOU ? '<span class="iou-tag">IOU</span>' : ''}
                        </div>
                        <div class="loot-amount">
                            <span>${item.amount}x</span>
                            ${item.odds ? `<span class="loot-odds">${formatPercentage(item.odds)}</span>` : ''}
                        </div>
                    </div>
                `).join('')}
                ${hasMore ? `<div class="loot-item more-loot">
                    <div class="loot-name">+${loot.length - limit} more items...</div>
                </div>` : ''}
            </div>
        </div>
    `;
}

// Apply filters to both pickpocket targets and picklock chests
function applyPickpocketFilters(pickpocketData, picklockChests, pickpocketContainer, picklockContainer) {
    const sortBy = document.getElementById('sortPickpocket').value;
    const minLevel = parseInt(document.getElementById('minLevel').value) || 0;
    const crimeType = document.getElementById('crimeTypeFilter').value;
    
    // Handle visibility based on crime type
    if (crimeType === 'all') {
        pickpocketContainer.style.display = 'block';
        picklockContainer.style.display = 'block';
    } else if (crimeType === 'pickpocket') {
        pickpocketContainer.style.display = 'block';
        picklockContainer.style.display = 'none';
    } else if (crimeType === 'picklock') {
        pickpocketContainer.style.display = 'none';
        picklockContainer.style.display = 'block';
    }
    
    // Filter pickpocket data
    let filteredPickpocketData = pickpocketData.filter(target => {
        const requiredLevel = target.requirements?.[0]?.level || 0;
        return requiredLevel >= minLevel;
    });
    
    // Sort pickpocket data
    switch (sortBy) {
        case 'level':
            filteredPickpocketData.sort((a, b) => (a.requirements?.[0]?.level || 0) - (b.requirements?.[0]?.level || 0));
            break;
        case 'level-desc':
            filteredPickpocketData.sort((a, b) => (b.requirements?.[0]?.level || 0) - (a.requirements?.[0]?.level || 0));
            break;
        case 'xp':
            filteredPickpocketData.sort((a, b) => a.xp - b.xp);
            break;
        case 'xp-desc':
            filteredPickpocketData.sort((a, b) => b.xp - a.xp);
            break;
        case 'success':
            filteredPickpocketData.sort((a, b) => a.baseProbabilityOfSuccess - b.baseProbabilityOfSuccess);
            break;
        case 'success-desc':
            filteredPickpocketData.sort((a, b) => b.baseProbabilityOfSuccess - a.baseProbabilityOfSuccess);
            break;
    }
    
    // Filter and sort picklock chests
    // Note: picklock chests don't have level requirements, so we'll just apply sorting
    let filteredPicklockChests = [...picklockChests];
    
    // Sort picklock chests (mainly by success rate)
    switch (sortBy) {
        case 'success':
            filteredPicklockChests.sort((a, b) => a.baseProbabilityOfSuccess - b.baseProbabilityOfSuccess);
            break;
        case 'success-desc':
            filteredPicklockChests.sort((a, b) => b.baseProbabilityOfSuccess - a.baseProbabilityOfSuccess);
            break;
        default:
            // For other sort options, just sort by ID
            filteredPicklockChests.sort((a, b) => a._id - b._id);
    }
    
    // Render filtered data
    renderPickpocketCards(filteredPickpocketData, pickpocketContainer);
    renderPicklockChests(filteredPicklockChests, picklockContainer);
}

// Render world entity loot data
function renderWorldEntityLootView(data, container) {
    // Create filter controls
    const filterControls = document.createElement('div');
    filterControls.className = 'filter-options';
    filterControls.innerHTML = `
        <div class="filter-group">
            <span class="filter-label">Sort by:</span>
            <select id="sortWorldLoot" class="form-control form-control-sm">
                <option value="id">ID (Low to High)</option>
                <option value="id-desc">ID (High to Low)</option>
                <option value="desc">Description (A-Z)</option>
                <option value="type">Type</option>
                <option value="success-desc">Success Rate (High to Low)</option>
                <option value="respawn">Respawn Time (Low to High)</option>
                <option value="respawn-desc">Respawn Time (High to Low)</option>
            </select>
        </div>
        <div class="filter-group">
            <span class="filter-label">Filter Type:</span>
            <select id="filterType" class="form-control form-control-sm">
                <option value="all">All</option>
                <option value="search">Search Only</option>
                <option value="picklock">Picklock Only</option>
                <option value="treasure">Treasure Maps</option>
            </select>
        </div>
        <button id="applyWorldLootFilters" class="btn btn-sm btn-primary">Apply</button>
        <button id="resetWorldLootFilters" class="btn btn-sm btn-outline-secondary">Reset</button>
    `;
    
    container.appendChild(filterControls);
    
    // Create container for loot cards
    const worldLootView = document.createElement('div');
    worldLootView.className = 'world-loot-view';
    container.appendChild(worldLootView);
    
    // Render loot cards
    renderWorldLootCards(data, worldLootView);
    
    // Set up event listeners for filters
    document.getElementById('applyWorldLootFilters').addEventListener('click', () => {
        applyWorldLootFilters(data, worldLootView);
    });
    
    document.getElementById('resetWorldLootFilters').addEventListener('click', () => {
        document.getElementById('sortWorldLoot').value = 'id';
        document.getElementById('filterType').value = 'all';
        renderWorldLootCards(data, worldLootView);
    });
}

function renderWorldLootCards(data, container) {
    container.innerHTML = '';
    
    if (!Array.isArray(data)) {
        container.innerHTML = '<p class="text-center">Invalid data format</p>';
        return;
    }
    
    data.forEach(entity => {
        // Determine entity type based on description
        let entityType = 'search';
        let typeIcon = 'bi-search';
        
        if (entity.desc.toLowerCase().includes('picklock')) {
            entityType = 'picklock';
            typeIcon = 'bi-key';
        } else if (entity.desc.toLowerCase().includes('treasure map')) {
            entityType = 'treasure';
            typeIcon = 'bi-map';
        } else if (entity.desc.toLowerCase().includes('chest')) {
            typeIcon = 'bi-box';
        }
        
        // Create card
        const card = document.createElement('div');
        card.className = `world-loot-card ${entityType}-type`;
        card.setAttribute('data-type', entityType);
        
        // Get success rate as percentage
        const successRate = formatPercentage(entity.baseProbabilityOfSuccess);
        const maxSuccessRate = formatPercentage(entity.maxLvlProbabilityOfSuccess);
        const successRateWidth = Math.min(100, Math.round(entity.baseProbabilityOfSuccess * 100));
        
        // Determine difficulty class based on success rate
        let difficultyClass = 'difficulty-easy';
        if (entity.baseProbabilityOfSuccess <= 0.25) {
            difficultyClass = 'difficulty-hard';
        } else if (entity.baseProbabilityOfSuccess <= 0.5) {
            difficultyClass = 'difficulty-medium';
        }
        
        // Format respawn time
        const respawnTime = entity.respawnTicks > 0 
            ? `${entity.respawnTicks} ticks` 
            : 'No respawn';
        
        // Count total possible loot items
        const baseLootCount = entity.baseLoot ? entity.baseLoot.length : 0;
        const lootCount = entity.loot ? entity.loot.length : 0;
        const totalLoot = baseLootCount + lootCount;
        
        // Generate card content
        card.innerHTML = `
            <div class="loot-header ${difficultyClass}">
                <div class="loot-title">
                    <i class="bi ${typeIcon} me-2"></i>
                    <h4>${entity.desc}</h4>
                </div>
                <div class="loot-type-badge">
                    <span class="badge ${getEntityTypeBadgeClass(entityType)}">${capitalizeFirstLetter(entityType)}</span>
                </div>
            </div>
            <div class="loot-details">
                <div class="loot-stats">
                    <div class="stat-item">
                        <div class="stat-label">Success Chance</div>
                        <div class="stat-value">${successRate} - ${maxSuccessRate}</div>
                        <div class="probability-bar">
                            <div class="probability-fill" style="width: ${successRateWidth}%"></div>
                        </div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-label">Respawn Time</div>
                        <div class="stat-value">
                            <i class="bi bi-clock me-1"></i>
                            <span>${respawnTime}</span>
                        </div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-label">Loot Chance on Respawn</div>
                        <div class="stat-value">${formatPercentage(entity.oddsOfHavingLootOnRespawn)}</div>
                        <div class="probability-bar">
                            <div class="probability-fill" style="width: ${Math.min(100, Math.round(entity.oddsOfHavingLootOnRespawn * 100))}%"></div>
                        </div>
                    </div>
                </div>
                
                <div class="loot-summary">
                    <div class="loot-count">
                        <i class="bi bi-bag me-1"></i>
                        <span>${totalLoot} possible items</span>
                    </div>
                    <button class="btn btn-sm btn-outline-primary view-loot-details">
                        <i class="bi bi-eye me-1"></i>View Loot Details
                    </button>
                </div>
            </div>
        `;
        
        // Add click handler to show detailed view
        card.querySelector('.view-loot-details').addEventListener('click', () => {
            showItemDetails(entity);
        });
        
        // Add the entire card as clickable to show details
        card.addEventListener('click', (e) => {
            // Only trigger if not clicking the details button (to avoid double triggering)
            if (!e.target.closest('.view-loot-details')) {
                showItemDetails(entity);
            }
        });
        
        container.appendChild(card);
    });
}

function capitalizeFirstLetter(string) {
    return string.charAt(0).toUpperCase() + string.slice(1);
}

function getEntityTypeBadgeClass(type) {
    switch (type) {
        case 'picklock': return 'bg-danger';
        case 'treasure': return 'bg-warning text-dark';
        case 'search': return 'bg-info text-dark';
        default: return 'bg-secondary';
    }
}

function applyWorldLootFilters(data, container) {
    const sortBy = document.getElementById('sortWorldLoot').value;
    const filterType = document.getElementById('filterType').value;
    
    // Filter data
    let filteredData = [...data];
    
    if (filterType !== 'all') {
        filteredData = filteredData.filter(entity => {
            if (filterType === 'picklock' && entity.desc.toLowerCase().includes('picklock')) {
                return true;
            } else if (filterType === 'search' && 
                !entity.desc.toLowerCase().includes('picklock') && 
                !entity.desc.toLowerCase().includes('treasure map')) {
                return true;
            } else if (filterType === 'treasure' && entity.desc.toLowerCase().includes('treasure map')) {
                return true;
            }
            return false;
        });
    }
    
    // Sort data
    switch (sortBy) {
        case 'id':
            filteredData.sort((a, b) => a._id - b._id);
            break;
        case 'id-desc':
            filteredData.sort((a, b) => b._id - a._id);
            break;
        case 'desc':
            filteredData.sort((a, b) => a.desc.localeCompare(b.desc));
            break;
        case 'type':
            filteredData.sort((a, b) => {
                const typeA = getEntityType(a.desc);
                const typeB = getEntityType(b.desc);
                return typeA.localeCompare(typeB);
            });
            break;
        case 'success-desc':
            filteredData.sort((a, b) => b.baseProbabilityOfSuccess - a.baseProbabilityOfSuccess);
            break;
        case 'respawn':
            filteredData.sort((a, b) => a.respawnTicks - b.respawnTicks);
            break;
        case 'respawn-desc':
            filteredData.sort((a, b) => b.respawnTicks - a.respawnTicks);
            break;
    }
    
    renderWorldLootCards(filteredData, container);
}

function getEntityType(desc) {
    if (desc.toLowerCase().includes('picklock')) {
        return 'picklock';
    } else if (desc.toLowerCase().includes('treasure map')) {
        return 'treasure';
    } else {
        return 'search';
    }
}

// Render NPC view
function renderNpcView(data, container) {
    // Import and use the NPC renderer
    renderNpcs(data, container);
}

// Render quest view
function renderQuestView(quests, container) {
    if (!Array.isArray(quests) || quests.length === 0) {
        container.innerHTML = `
            <div class="placeholder-message">
                <i class="bi bi-exclamation-triangle"></i>
                <h3>No quest data available</h3>
                <p>The selected data source contains no quests or is not in the expected format.</p>
            </div>
        `;
        return;
    }
    
    // Create filter controls
    const filterControls = document.createElement('div');
    filterControls.className = 'filter-options';
    filterControls.innerHTML = `
        <div class="filter-group">
            <span class="filter-label">Sort by:</span>
            <select id="sortQuests" class="form-control form-control-sm">
                <option value="id">ID (Low to High)</option>
                <option value="id-desc">ID (High to Low)</option>
                <option value="name">Name (A-Z)</option>
                <option value="checkpoints">Length (Shortest First)</option>
                <option value="checkpoints-desc">Length (Longest First)</option>
            </select>
        </div>
        <button id="applyQuestFilters" class="btn btn-sm btn-primary">Apply</button>
        <button id="resetQuestFilters" class="btn btn-sm btn-outline-secondary">Reset</button>
    `;
    
    container.appendChild(filterControls);
    
    // Create container for quest cards
    const questView = document.createElement('div');
    questView.className = 'quest-view';
    container.appendChild(questView);
    
    // Render quest cards
    renderQuestCards(quests, questView);
    
    // Set up event listeners for filters
    document.getElementById('applyQuestFilters').addEventListener('click', () => {
        applyQuestFilters(quests, questView);
    });
    
    document.getElementById('resetQuestFilters').addEventListener('click', () => {
        document.getElementById('sortQuests').value = 'id';
        renderQuestCards(quests, questView);
    });
}

function renderQuestCards(quests, container) {
    container.innerHTML = '';
    
    quests.forEach(quest => {
        const card = document.createElement('div');
        card.className = 'quest-card';
        card.setAttribute('data-quest-id', quest._id);
        
        // Determine progress percentage based on checkpoint count
        const checkpointCount = quest.checkpoints.length;
        const progressClass = Math.min(checkpointCount, 8) <= 8 ? 'short-quest' : 
                             Math.min(checkpointCount, 12) <= 12 ? 'medium-quest' : 'long-quest';
        
        // Count rewards by type
        const expRewards = quest.reward.exp ? quest.reward.exp.length : 0;
        const itemRewards = quest.reward.items ? quest.reward.items.length : 0;
        const extraRewards = quest.reward.extra ? quest.reward.extra.length : 0;
        const totalRewards = expRewards + itemRewards + extraRewards;
        
        card.innerHTML = `
            <div class="quest-header ${progressClass}">
                <div class="quest-title">
                    <i class="bi bi-journal-text"></i>
                    <h4>${quest.name}</h4>
                </div>
                <div class="quest-id">ID: ${quest._id}</div>
            </div>
            <div class="quest-details">
                <div class="quest-description">${quest.desc}</div>
                
                <div class="quest-stats">
                    <div class="stat-item">
                        <div class="stat-label">Checkpoints</div>
                        <div class="stat-value">
                            <i class="bi bi-signpost-2-fill"></i> ${checkpointCount} Steps
                        </div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-label">Rewards</div>
                        <div class="stat-value">
                            <i class="bi bi-gift-fill"></i> ${totalRewards} Total
                        </div>
                    </div>
                </div>
                
                <div class="checkpoint-progress">
                    <h5>Quest Progress Overview</h5>
                    <div class="progress-steps">
                        ${generateProgressSteps(quest.checkpoints)}
                    </div>
                </div>
                
                <div class="quest-summary">
                    <h5>Rewards Summary</h5>
                    <div class="rewards-summary">
                        ${expRewards > 0 ? `<span class="reward-badge exp-badge"><i class="bi bi-star-fill"></i> ${expRewards} Skills</span>` : ''}
                        ${itemRewards > 0 ? `<span class="reward-badge item-badge"><i class="bi bi-box-fill"></i> ${itemRewards} Items</span>` : ''}
                        ${extraRewards > 0 ? `<span class="reward-badge extra-badge"><i class="bi bi-plus-circle-fill"></i> ${extraRewards} Extras</span>` : ''}
                    </div>
                </div>
                
                <div class="quest-actions">
                    <button class="btn btn-primary view-quest-details">
                        <i class="bi bi-eye"></i> View Full Quest Details
                    </button>
                </div>
            </div>
        `;
        
        // Add event listener for view details button
        card.querySelector('.view-quest-details').addEventListener('click', () => {
            showQuestDetails(quest);
        });
        
        container.appendChild(card);
    });
}

function generateProgressSteps(checkpoints) {
    if (!checkpoints || checkpoints.length === 0) {
        return '<div class="no-checkpoints">No checkpoint data available</div>';
    }
    
    // Limit visible checkpoints to max 5 for preview
    const maxPreviewCheckpoints = 5;
    const showCountIndicator = checkpoints.length > maxPreviewCheckpoints;
    const previewCheckpoints = checkpoints.slice(0, maxPreviewCheckpoints);
    
    let stepsHTML = `
        <div class="checkpoint-timeline">
            ${previewCheckpoints.map((checkpoint, index) => `
                <div class="checkpoint-step">
                    <div class="step-marker">${index}</div>
                    <div class="step-hint">${truncateText(checkpoint.hint, 60)}</div>
                </div>
            `).join('')}
            ${showCountIndicator ? `
                <div class="checkpoint-step more-steps">
                    <div class="step-marker">+${checkpoints.length - maxPreviewCheckpoints}</div>
                    <div class="step-hint">more steps...</div>
                </div>
            ` : ''}
        </div>
    `;
    
    return stepsHTML;
}

function truncateText(text, maxLength) {
    if (!text) return '';
    return text.length > maxLength ? text.substring(0, maxLength) + '...' : text;
}

function showQuestDetails(quest) {
    const detailsPanel = document.getElementById('dataDetails');
    detailsPanel.classList.add('open');
    
    // Generate HTML for the quest details
    let detailsHTML = `
        <div class="details-header">
            <div class="quest-title">
                <i class="bi bi-journal-text"></i>
                <h3>${quest.name}</h3>
                <span class="quest-id-badge">Quest #${quest._id}</span>
            </div>
            <button id="closeDetails" class="btn btn-sm btn-outline-secondary">
                <i class="bi bi-x-lg"></i>
            </button>
        </div>
        <div class="details-content">
            <div class="quest-detail-section">
                <h4>Description</h4>
                <p class="quest-description">${quest.desc}</p>
            </div>
            
            <div class="quest-detail-section">
                <h4>Rewards</h4>
                ${generateRewardsHTML(quest.reward)}
            </div>
            
            <div class="quest-detail-section">
                <h4>Journey (${quest.checkpoints.length} steps)</h4>
                ${generateCheckpointsHTML(quest.checkpoints)}
            </div>
            
            <div class="details-actions mt-3">
                <button id="analyzeQuest" class="btn btn-primary">
                    <i class="bi bi-robot"></i> Get Quest Strategy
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
    document.getElementById('analyzeQuest').addEventListener('click', async () => {
        const analyzeBtn = document.getElementById('analyzeQuest');
        analyzeBtn.disabled = true;
        analyzeBtn.innerHTML = `<i class="bi bi-hourglass-split"></i> Analyzing...`;
        
        try {
            const insights = await aiAssistant.suggestStrategies('questdefs', quest);
            
            // Add insights to the details panel
            const insightsSection = document.createElement('div');
            insightsSection.className = 'ai-insights mt-3';
            insightsSection.innerHTML = `
                <h4><i class="bi bi-lightbulb"></i> Quest Strategy & Tips</h4>
                <div class="insights-content">${marked.parse(insights)}</div>
            `;
            
            // Replace the button with the insights
            document.querySelector('.details-actions').replaceWith(insightsSection);
        } catch (error) {
            console.error("Error getting AI insights:", error);
            analyzeBtn.innerHTML = `<i class="bi bi-exclamation-triangle"></i> Error analyzing quest`;
            setTimeout(() => {
                analyzeBtn.disabled = false;
                analyzeBtn.innerHTML = `<i class="bi bi-robot"></i> Get Quest Strategy`;
            }, 2000);
        }
    });
}

function generateRewardsHTML(reward) {
    if (!reward) return '<p>No rewards specified</p>';
    
    let rewardsHTML = '<div class="rewards-container">';
    
    // Experience rewards
    if (reward.exp && reward.exp.length > 0) {
        rewardsHTML += `
            <div class="reward-section">
                <h5><i class="bi bi-star-fill"></i> Experience Rewards</h5>
                <div class="reward-items">
                    ${reward.exp.map(exp => `
                        <div class="reward-item exp-reward">
                            <div class="reward-icon">XP</div>
                            <div class="reward-details">
                                <div class="reward-name">${exp.skill.charAt(0).toUpperCase() + exp.skill.slice(1)}</div>
                                <div class="reward-value">
                                    ${exp.minAmount === exp.maxAmount 
                                        ? `${exp.minAmount} XP` 
                                        : `${exp.minAmount} - ${exp.maxAmount} XP`}
                                </div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }
    
    // Item rewards
    if (reward.items && reward.items.length > 0) {
        rewardsHTML += `
            <div class="reward-section">
                <h5><i class="bi bi-box-fill"></i> Item Rewards</h5>
                <div class="reward-items">
                    ${reward.items.map(item => `
                        <div class="reward-item item-reward">
                            <div class="reward-icon">
                                <i class="bi bi-box"></i>
                            </div>
                            <div class="reward-details">
                                <div class="reward-name">
                                    ${getItemName(item.itemId)} (ID: ${item.itemId})
                                    ${item.isIOU ? '<span class="iou-tag">IOU</span>' : ''}
                                </div>
                                <div class="reward-value">${item.amt}× item${item.amt > 1 ? 's' : ''}</div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }
    
    // Extra rewards
    if (reward.extra && reward.extra.length > 0) {
        rewardsHTML += `
            <div class="reward-section">
                <h5><i class="bi bi-award-fill"></i> Additional Rewards</h5>
                <ul class="extra-rewards">
                    ${reward.extra.map(extra => `
                        <li><i class="bi bi-check-circle-fill"></i> ${extra}</li>
                    `).join('')}
                </ul>
            </div>
        `;
    }
    
    rewardsHTML += `</div>`;
    return rewardsHTML;
}

function generateCheckpointsHTML(checkpoints) {
    if (!checkpoints || checkpoints.length === 0) {
        return '<p>No checkpoints available</p>';
    }
    
    return `
        <div class="checkpoint-journey">
            ${checkpoints.map((checkpoint, index) => `
                <div class="journey-step">
                    <div class="step-number">${index}</div>
                    <div class="step-content">
                        <div class="step-title">Checkpoint ${index}</div>
                        <div class="step-description">${checkpoint.hint}</div>
                    </div>
                </div>
            `).join('')}
        </div>
    `;
}

function applyQuestFilters(quests, container) {
    const sortBy = document.getElementById('sortQuests').value;
    
    // Make a copy of quests to sort
    let sortedQuests = [...quests];
    
    // Sort the quests
    switch (sortBy) {
        case 'id':
            sortedQuests.sort((a, b) => a._id - b._id);
            break;
        case 'id-desc':
            sortedQuests.sort((a, b) => b._id - a._id);
            break;
        case 'name':
            sortedQuests.sort((a, b) => a.name.localeCompare(b.name));
            break;
        case 'checkpoints':
            sortedQuests.sort((a, b) => a.checkpoints.length - b.checkpoints.length);
            break;
        case 'checkpoints-desc':
            sortedQuests.sort((a, b) => b.checkpoints.length - a.checkpoints.length);
            break;
    }
    
    renderQuestCards(sortedQuests, container);
}

// Get AI insights for the current data source
async function getDataInsights(source) {
    const chatMessages = document.getElementById('chatMessages');
    
    // Add system message
    const systemMessage = document.createElement('div');
    systemMessage.className = 'message ai-message';
    systemMessage.innerHTML = `
        <div class="message-content">
            <p>What would you like to know about the ${formatSourceName(source)} data?</p>
            <div class="loading-message">
                <p>Analyzing data
                <span class="loading-dots">
                    <span>.</span><span>.</span><span>.</span>
                </span></p>
            </div>
        </div>
    `;
    chatMessages.appendChild(systemMessage);
    chatMessages.scrollTop = chatMessages.scrollHeight;
    
    try {
        const insights = await aiAssistant.analyzeData(source);
        
        // Update system message with insights
        systemMessage.innerHTML = `
            <div class="message-content">
                <p>What would you like to know about the ${formatSourceName(source)} data?</p>
                <div class="data-insights">
                    <h5>Quick Insights:</h5>
                    ${marked.parse(insights)}
                </div>
            </div>
        `;
    } catch (error) {
        console.error('Error getting data insights:', error);
        systemMessage.innerHTML = `
            <div class="message-content">
                <p>What would you like to know about the ${formatSourceName(source)} data?</p>
            </div>
        `;
    }
    
    chatMessages.scrollTop = chatMessages.scrollHeight;
}

// Render pickpocket cards
function renderPickpocketCards(pickpocketData, container) {
    // Clear container except for any headers
    const headers = container.querySelectorAll('.section-header');
    container.innerHTML = '';
    headers.forEach(header => container.appendChild(header));

    if (!Array.isArray(pickpocketData) || pickpocketData.length === 0) {
        const placeholder = document.createElement('div');
        placeholder.className = 'placeholder-message';
        placeholder.innerHTML = `<p>No pickpocket targets available</p>`;
        container.appendChild(placeholder);
        return;
    }

    // Create and append pickpocket cards
    pickpocketData.forEach(target => {
        // Determine success rate for display
        const successRate = formatPercentage(target.baseProbabilityOfSuccess);
        const maxSuccessRate = formatPercentage(target.maxLvlProbabilityOfSuccess);
        const successRateWidth = Math.min(100, Math.round(target.baseProbabilityOfSuccess * 100));
        
        // Calculate guaranteed vs. random loot
        const baseLootCount = target.baseLoot ? target.baseLoot.length : 0;
        const lootCount = target.loot ? target.loot.length : 0;
        const totalLoot = baseLootCount + lootCount;
        
        // Determine crime level requirement
        const crimeLevel = target.requirements && target.requirements.length > 0 
            ? target.requirements[0].level || 0 
            : 0;
        
        // Create difficulty class based on success rate
        let difficultyClass = 'difficulty-easy';
        if (target.baseProbabilityOfSuccess <= 0.25) {
            difficultyClass = 'difficulty-hard';
        } else if (target.baseProbabilityOfSuccess <= 0.5) {
            difficultyClass = 'difficulty-medium';
        }
        
        const card = document.createElement('div');
        card.className = 'pickpocket-card';
        card.setAttribute('data-target-id', target._id);
        
        card.innerHTML = `
            <div class="pickpocket-header ${difficultyClass}">
                <div class="pickpocket-title">
                    <i class="bi bi-person-fill-slash"></i>
                    <h4>${target.desc}</h4>
                </div>
                <div class="pickpocket-level">
                    <i class="bi bi-shield-lock-fill"></i> Level ${crimeLevel}
                </div>
            </div>
            <div class="pickpocket-details">
                <div class="pickpocket-stats">
                    <div class="stat-item">
                        <div class="stat-label">Success Rate</div>
                        <div class="stat-value">${successRate} - ${maxSuccessRate}</div>
                        <div class="probability-bar">
                            <div class="probability-fill" style="width: ${successRateWidth}%"></div>
                        </div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-label">XP Reward</div>
                        <div class="stat-value">${target.xp} XP</div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-label">Risk</div>
                        <div class="stat-value risk-indicator">
                            <i class="bi bi-exclamation-triangle risk-icon"></i>
                            <span class="risk-text">${target.stunDamage} damage (${target.stunTicks} ticks)</span>
                        </div>
                    </div>
                    <div class="stat-item">
                        <div class="stat-label">Loot Items</div>
                        <div class="stat-value">${totalLoot} total items</div>
                    </div>
                </div>
                
                ${renderLootSection(target.baseLoot, "Guaranteed Loot")}
                ${renderLootSection(target.loot, "Possible Loot", 5)} <!-- Limited to 5 items -->
                
                <div class="pickpocket-actions">
                    <button class="btn btn-sm btn-primary view-full-pickpocket">
                        <i class="bi bi-eye"></i> View Full Details
                    </button>
                </div>
            </div>
        `;
        
        // Add click handler to view full details
        card.querySelector('.view-full-pickpocket').addEventListener('click', () => {
            showItemDetails(target);
        });
        
        container.appendChild(card);
    });
}

// Initialize the application when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    initApp();
    updateSavedQueriesList();
    
    // Set up credits button event listener
    const creditsButton = document.getElementById('creditsButton');
    if (creditsButton) {
        creditsButton.addEventListener('click', (e) => {
            // URL is already set in the href attribute, but we could add analytics tracking here if needed
            console.log('Credits button clicked');
        });
    }
});

// Add a customized getItemName function to translate item IDs to human-readable names
function getItemName(itemId) {
    // This is a simple mapping for common items. 
    // In a real application, this would be more comprehensive or fetch from a database
    const commonItems = {
        52: "Bronze Helmet",
        120: "Iron Helmet",
        53: "Steel Helmet",
        54: "Palladium Helmet",
        122: "Bronze Full Helm",
        128: "Iron Full Helm",
        123: "Steel Full Helm",
        124: "Palladium Full Helm",
        129: "Red Cape",
        130: "Blue Cape",
        131: "Green Cape",
        133: "Orange Cape",
        134: "Yellow Cape",
        132: "Black Cape",
        135: "Purple Cape",
        40: "Bronze Platebody",
        41: "Bronze Platelegs",
        118: "Iron Platebody",
        119: "Iron Platelegs",
        42: "Steel Platebody",
        43: "Steel Platelegs",
        44: "Palladium Platebody",
        45: "Palladium Platelegs",
        92: "Bronze Gloves",
        121: "Iron Gloves",
        93: "Steel Gloves",
        94: "Palladium Gloves",
        185: "Bronze Shield",
        191: "Iron Shield",
        186: "Steel Shield",
        187: "Palladium Shield",
        188: "Coronium Shield",
        56: "Bronze Battleaxe",
        57: "Iron Battleaxe",
        63: "Steel Battleaxe",
        78: "Palladium Battleaxe",
        58: "Bronze Sword",
        59: "Iron Sword",
        60: "Steel Sword",
        61: "Palladium Sword",
        62: "Coronium Sword",
        175: "Flame Scroll",
        176: "Water Scroll",
        177: "Nature Scroll",
        178: "Fury Scroll",
        179: "Rage Scroll",
        180: "Energy Scroll",
        181: "Warp Scroll",
        149: "Scroll",
        150: "Pine Scroll",
        6: "Coins"
    };
    
    return commonItems[itemId] || `Item ${itemId}`;
}