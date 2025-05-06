// ... existing code ...

// Add this new function to handle NPC loot table rendering
function renderNpcLootTablesView(data, container) {
    // Extract the main loot table arrays
    const rareLootTable = data.rareLootTable || {};
    const rootLootTables = data.rootLootTables || [];
    const npcLootTables = data.npcLootTables || [];
    
    // Create filter controls
    const filterControls = document.createElement('div');
    filterControls.className = 'filter-options';
    filterControls.innerHTML = `
        <div class="filter-group">
            <span class="filter-label">Sort by:</span>
            <select id="sortNpcLoot" class="form-control form-control-sm">
                <option value="id">ID (Low to High)</option>
                <option value="id-desc">ID (High to Low)</option>
                <option value="name">NPC Name (A-Z)</option>
                <option value="rarity">Rare Loot Chance (High to Low)</option>
                <option value="base-loot">Base Loot Count (High to Low)</option>
                <option value="treasure">Treasure Map Level</option>
            </select>
        </div>
        <div class="filter-group">
            <span class="filter-label">Filter by:</span>
            <select id="filterNpcLoot" class="form-control form-control-sm">
                <option value="all">All NPCs</option>
                <option value="rare">Has Rare Loot</option>
                <option value="root">Has Root Loot</option>
                <option value="treasure">Has Treasure Map</option>
                <option value="minRare">Rare Loot ≥ 1%</option>
            </select>
        </div>
        <div class="filter-group">
            <span class="filter-label">Search:</span>
            <input type="text" id="searchNpcLoot" placeholder="Search by name or drops..." class="form-control form-control-sm">
        </div>
        <button id="applyLootFilters" class="btn btn-sm btn-primary">Apply</button>
        <button id="resetLootFilters" class="btn btn-sm btn-outline-secondary">Reset</button>
    `;
    
    container.appendChild(filterControls);
    
    // Create summary statistics
    const statsSummary = document.createElement('div');
    statsSummary.className = 'loot-summary-stats';
    statsSummary.innerHTML = `
        <div class="stats-card">
            <div class="stat-value">${npcLootTables.length}</div>
            <div class="stat-label">NPC Loot Tables</div>
        </div>
        <div class="stats-card">
            <div class="stat-value">${npcLootTables.filter(t => t.rareLootProbability > 0).length}</div>
            <div class="stat-label">With Rare Loot</div>
        </div>
        <div class="stats-card">
            <div class="stat-value">${npcLootTables.filter(t => t.rootLoot).length}</div>
            <div class="stat-label">With Root Loot</div>
        </div>
        <div class="stats-card">
            <div class="stat-value">${npcLootTables.filter(t => t.treasureMap).length}</div>
            <div class="stat-label">With Treasure Maps</div>
        </div>
    `;
    
    container.appendChild(statsSummary);

    // Create container for loot tables
    const lootTablesContainer = document.createElement('div');
    lootTablesContainer.className = 'npc-loot-tables';
    lootTablesContainer.id = 'npcLootTablesContainer';
    container.appendChild(lootTablesContainer);
    
    // Render the loot tables
    renderNpcLootTables(npcLootTables, lootTablesContainer, rootLootTables, rareLootTable);
    
    // Set up event listeners
    setupNpcLootEventListeners(npcLootTables, container, rootLootTables, rareLootTable);
}

// Function to render NPC loot tables
function renderNpcLootTables(lootTables, container, rootLootTables, rareLootTable) {
    container.innerHTML = '';
    
    if (!lootTables || lootTables.length === 0) {
        container.innerHTML = '<div class="no-data-message">No NPC loot tables available</div>';
        return;
    }
    
    // Create the loot tables grid
    const lootGrid = document.createElement('div');
    lootGrid.className = 'loot-tables-grid';
    
    lootTables.forEach(table => {
        const card = createNpcLootCard(table, rootLootTables, rareLootTable);
        lootGrid.appendChild(card);
    });
    
    container.appendChild(lootGrid);
}

// Function to create a loot table card
function createNpcLootCard(table, rootLootTables, rareLootTable) {
    const hasRareLoot = table.rareLootProbability > 0;
    const hasRootLoot = table.rootLoot && table.rootLoot.probability > 0;
    const hasTreasureMap = table.treasureMap && table.treasureMap.odds > 0;
    
    // Determine card class based on properties
    let cardClass = 'npc-loot-card';
    if (hasRareLoot) cardClass += ' has-rare-loot';
    if (hasRootLoot) cardClass += ' has-root-loot';
    if (hasTreasureMap) cardClass += ' has-treasure-map';
    
    // Calculate total base loot and possible loot
    const baseLootCount = table.baseLoot ? table.baseLoot.length : 0;
    const lootCount = table.loot ? table.loot.length : 0;
    
    // Create the card
    const card = document.createElement('div');
    card.className = cardClass;
    card.setAttribute('data-table-id', table._id);
    
    // Format the header with NPC info
    card.innerHTML = `
        <div class="loot-card-header">
            <div class="npc-info">
                <h4 class="npc-name">${table.npc}</h4>
                <span class="npc-id">#${table._id}</span>
            </div>
            <div class="loot-badges">
                ${hasRareLoot ? 
                  `<span class="loot-badge rare-badge" title="Rare Loot Chance: ${formatPercentage(table.rareLootProbability)}">
                    <i class="bi bi-gem"></i> ${formatPercentage(table.rareLootProbability)}
                   </span>` : ''}
                ${hasRootLoot ? 
                  `<span class="loot-badge root-badge" title="Root Loot Chance: ${formatPercentage(table.rootLoot.probability)}">
                    <i class="bi bi-tree"></i> ${formatPercentage(table.rootLoot.probability)}
                   </span>` : ''}
                ${hasTreasureMap ? 
                  `<span class="loot-badge treasure-badge" title="Treasure Map Chance: ${formatPercentage(table.treasureMap.odds)}">
                    <i class="bi bi-map"></i> Level ${table.treasureMap.level}
                   </span>` : ''}
            </div>
        </div>
        
        <div class="loot-card-body">
            <div class="loot-overview">
                <div class="loot-stat">
                    <span class="stat-name">Base Loot:</span>
                    <span class="stat-value">${baseLootCount} item${baseLootCount !== 1 ? 's' : ''}</span>
                </div>
                <div class="loot-stat">
                    <span class="stat-name">Possible Loot:</span>
                    <span class="stat-value">${lootCount} item${lootCount !== 1 ? 's' : ''}</span>
                </div>
            </div>
            
            ${baseLootCount > 0 ? `
            <div class="loot-preview base-loot">
                <h5>Guaranteed Drops:</h5>
                <div class="loot-items">
                    ${table.baseLoot.slice(0, 3).map(item => `
                        <div class="loot-item">
                            <span class="item-name">${item.name || getItemName(item.itemId)}</span>
                            <span class="item-amount">${item.amount}×</span>
                            ${item.isIOU ? '<span class="iou-tag">IOU</span>' : ''}
                        </div>
                    `).join('')}
                    ${baseLootCount > 3 ? `<div class="more-items">+${baseLootCount - 3} more</div>` : ''}
                </div>
            </div>
            ` : ''}
            
            ${lootCount > 0 ? `
            <div class="loot-preview possible-loot">
                <h5>Possible Drops:</h5>
                <div class="loot-items">
                    ${table.loot.slice(0, 3).map(item => `
                        <div class="loot-item">
                            <span class="item-name">${item.name || getItemName(item.itemId)}</span>
                            <div class="item-details">
                                <span class="item-amount">${item.amount}×</span>
                                <span class="item-odds">${formatPercentage(item.odds)}</span>
                                ${item.isIOU ? '<span class="iou-tag">IOU</span>' : ''}
                            </div>
                        </div>
                    `).join('')}
                    ${lootCount > 3 ? `<div class="more-items">+${lootCount - 3} more</div>` : ''}
                </div>
            </div>
            ` : ''}
        </div>
        
        <div class="loot-card-footer">
            <button class="btn btn-sm btn-outline-primary view-loot-details">
                <i class="bi bi-eye"></i> View Full Drops
            </button>
        </div>
    `;
    
    return card;
}

// Set up event listeners for NPC loot tables
function setupNpcLootEventListeners(npcLootTables, container, rootLootTables, rareLootTable) {
    // Search functionality
    const searchInput = document.getElementById('searchNpcLoot');
    if (searchInput) {
        searchInput.addEventListener('input', (e) => {
            const searchTerm = e.target.value.toLowerCase();
            filterNpcLootTables(npcLootTables, searchTerm, 'search', container, rootLootTables, rareLootTable);
        });
    }
    
    // Apply filters button
    const applyButton = document.getElementById('applyLootFilters');
    if (applyButton) {
        applyButton.addEventListener('click', () => {
            const sortBy = document.getElementById('sortNpcLoot').value;
            const filterBy = document.getElementById('filterNpcLoot').value;
            const searchTerm = document.getElementById('searchNpcLoot').value.toLowerCase();
            
            sortAndFilterNpcLootTables(npcLootTables, sortBy, filterBy, searchTerm, container, rootLootTables, rareLootTable);
        });
    }
    
    // Reset filters button
    const resetButton = document.getElementById('resetLootFilters');
    if (resetButton) {
        resetButton.addEventListener('click', () => {
            document.getElementById('sortNpcLoot').value = 'id';
            document.getElementById('filterNpcLoot').value = 'all';
            document.getElementById('searchNpcLoot').value = '';
            
            renderNpcLootTables(npcLootTables, container, rootLootTables, rareLootTable);
        });
    }
    
    // View details buttons
    container.addEventListener('click', (e) => {
        const viewButton = e.target.closest('.view-loot-details');
        if (viewButton) {
            const lootCard = viewButton.closest('.npc-loot-card');
            const tableId = parseInt(lootCard.getAttribute('data-table-id'));
            const lootTable = npcLootTables.find(t => t._id === tableId);
            
            if (lootTable) {
                showNpcLootDetails(lootTable, rootLootTables, rareLootTable);
            }
        }
    });
}

// Function to sort and filter NPC loot tables
function sortAndFilterNpcLootTables(lootTables, sortBy, filterBy, searchTerm, container, rootLootTables, rareLootTable) {
    let filteredTables = [...lootTables];
    
    // Apply filters
    if (filterBy !== 'all') {
        switch (filterBy) {
            case 'rare':
                filteredTables = filteredTables.filter(t => t.rareLootProbability > 0);
                break;
            case 'root':
                filteredTables = filteredTables.filter(t => t.rootLoot && t.rootLoot.probability > 0);
                break;
            case 'treasure':
                filteredTables = filteredTables.filter(t => t.treasureMap && t.treasureMap.odds > 0);
                break;
            case 'minRare':
                filteredTables = filteredTables.filter(t => t.rareLootProbability >= 0.01);
                break;
        }
    }
    
    // Apply search if term exists
    if (searchTerm) {
        filteredTables = filteredTables.filter(t => {
            // Search in NPC name
            if (t.npc.toLowerCase().includes(searchTerm)) return true;
            
            // Search in base loot names
            if (t.baseLoot && t.baseLoot.some(item => 
                (item.name && item.name.toLowerCase().includes(searchTerm)) || 
                (getItemName(item.itemId).toLowerCase().includes(searchTerm))
            )) return true;
            
            // Search in possible loot names
            if (t.loot && t.loot.some(item => 
                (item.name && item.name.toLowerCase().includes(searchTerm)) || 
                (getItemName(item.itemId).toLowerCase().includes(searchTerm))
            )) return true;
            
            return false;
        });
    }
    
    // Apply sorting
    switch (sortBy) {
        case 'id':
            filteredTables.sort((a, b) => a._id - b._id);
            break;
        case 'id-desc':
            filteredTables.sort((a, b) => b._id - a._id);
            break;
        case 'name':
            filteredTables.sort((a, b) => a.npc.localeCompare(b.npc));
            break;
        case 'rarity':
            filteredTables.sort((a, b) => b.rareLootProbability - a.rareLootProbability);
            break;
        case 'base-loot':
            filteredTables.sort((a, b) => {
                const aCount = a.baseLoot ? a.baseLoot.length : 0;
                const bCount = b.baseLoot ? b.baseLoot.length : 0;
                return bCount - aCount;
            });
            break;
        case 'treasure':
            filteredTables.sort((a, b) => {
                const aLevel = a.treasureMap ? a.treasureMap.level : 0;
                const bLevel = b.treasureMap ? b.treasureMap.level : 0;
                return bLevel - aLevel;
            });
            break;
    }
    
    // Render the filtered tables
    renderNpcLootTables(filteredTables, container, rootLootTables, rareLootTable);
}

// Function to filter NPC loot tables based on search
function filterNpcLootTables(lootTables, searchTerm, filterType, container, rootLootTables, rareLootTable) {
    if (!searchTerm) {
        renderNpcLootTables(lootTables, container, rootLootTables, rareLootTable);
        return;
    }
    
    // Filter based on search term
    const filteredTables = lootTables.filter(t => {
        // Search in NPC name
        if (t.npc.toLowerCase().includes(searchTerm)) return true;
        
        // Search in base loot names
        if (t.baseLoot && t.baseLoot.some(item => 
            (item.name && item.name.toLowerCase().includes(searchTerm)) || 
            (getItemName(item.itemId).toLowerCase().includes(searchTerm))
        )) return true;
        
        // Search in possible loot names
        if (t.loot && t.loot.some(item => 
            (item.name && item.name.toLowerCase().includes(searchTerm)) || 
            (getItemName(item.itemId).toLowerCase().includes(searchTerm))
        )) return true;
        
        return false;
    });
    
    renderNpcLootTables(filteredTables, container, rootLootTables, rareLootTable);
}

// Show detailed view of an NPC loot table
function showNpcLootDetails(lootTable, rootLootTables, rareLootTable) {
    const detailsPanel = document.getElementById('dataDetails');
    if (!detailsPanel) return;
    
    detailsPanel.classList.add('open');
    
    // Prepare root loot information if available
    let rootLootHtml = '';
    if (lootTable.rootLoot && lootTable.rootLoot.probability > 0) {
        const rootLootTable = rootLootTables.find(t => t._id === lootTable.rootLoot.tableId);
        
        if (rootLootTable) {
            rootLootHtml = `
                <div class="detail-section">
                    <h4><i class="bi bi-tree"></i> Root Loot (${formatPercentage(lootTable.rootLoot.probability)} chance)</h4>
                    <p class="section-desc">${rootLootTable.desc}</p>
                    <div class="loot-items-grid">
                        ${rootLootTable.loot.map(item => `
                            <div class="loot-item-card">
                                <div class="loot-item-header">
                                    <div class="loot-item-name">${item.name || getItemName(item.itemId)}</div>
                                    <div class="loot-item-badge">${formatPercentage(item.odds)}</div>
                                </div>
                                <div class="loot-item-details">
                                    <div class="loot-amount">${item.amount}× (ID: ${item.itemId})</div>
                                    ${item.isIOU ? '<div class="loot-iou-tag">IOU</div>' : ''}
                                    <div class="loot-odds-bar">
                                        <div class="loot-odds-fill" style="width: ${Math.min(100, Math.round(item.odds * 100))}%"></div>
                                    </div>
                                </div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            `;
        }
    }
    
    // Prepare treasure map information if available
    let treasureMapHtml = '';
    if (lootTable.treasureMap && lootTable.treasureMap.odds > 0) {
        treasureMapHtml = `
            <div class="detail-section">
                <h4><i class="bi bi-map"></i> Treasure Map</h4>
                <div class="treasure-map-details">
                    <div class="property">
                        <div class="property-label">Level</div>
                        <div class="property-value">${lootTable.treasureMap.level}</div>
                    </div>
                    <div class="property">
                        <div class="property-label">Drop Chance</div>
                        <div class="property-value">${formatPercentage(lootTable.treasureMap.odds)}</div>
                    </div>
                </div>
            </div>
        `;
    }
    
    // Prepare rare loot information if available
    let rareLootHtml = '';
    if (lootTable.rareLootProbability > 0 && rareLootTable) {
        rareLootHtml = `
            <div class="detail-section">
                <h4><i class="bi bi-gem"></i> Rare Loot (${formatPercentage(lootTable.rareLootProbability)} chance)</h4>
                <div class="loot-items-grid">
                    ${rareLootTable.loot.map(item => `
                        <div class="loot-item-card">
                            <div class="loot-item-header">
                                <div class="loot-item-name">${item.name || getItemName(item.itemId)}</div>
                                <div class="loot-item-badge">${formatPercentage(item.odds)}</div>
                            </div>
                            <div class="loot-item-details">
                                <div class="loot-amount">${item.amount}× (ID: ${item.itemId})</div>
                                ${item.isIOU ? '<div class="loot-iou-tag">IOU</div>' : ''}
                                <div class="loot-odds-bar">
                                    <div class="loot-odds-fill" style="width: ${Math.min(100, Math.round(item.odds * 100))}%"></div>
                                </div>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }
    
    // Generate HTML for the details panel
    detailsPanel.innerHTML = `
        <div class="details-header">
            <div class="npc-title">
                <i class="bi bi-person-fill"></i>
                <h3>${lootTable.npc}</h3>
                <span class="npc-id-badge">Loot Table #${lootTable._id}</span>
            </div>
            <button id="closeDetails" class="btn btn-sm btn-outline-secondary">
                <i class="bi bi-x-lg"></i>
            </button>
        </div>
        <div class="details-content">
            <div class="loot-details-grid">
                <div class="main-loot-section">
                    ${lootTable.baseLoot && lootTable.baseLoot.length > 0 ? `
                        <div class="detail-section">
                            <h4><i class="bi bi-box"></i> Guaranteed Drops</h4>
                            <div class="loot-items-grid">
                                ${lootTable.baseLoot.map(item => `
                                    <div class="loot-item-card">
                                        <div class="loot-item-header">
                                            <div class="loot-item-name">${item.name || getItemName(item.itemId)}</div>
                                            <div class="loot-item-badge">100%</div>
                                        </div>
                                        <div class="loot-item-details">
                                            <div class="loot-amount">${item.amount}× (ID: ${item.itemId})</div>
                                            ${item.isIOU ? '<div class="loot-iou-tag">IOU</div>' : ''}
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    ` : ''}
                    
                    ${lootTable.loot && lootTable.loot.length > 0 ? `
                        <div class="detail-section">
                            <h4><i class="bi bi-box-seam"></i> Possible Drops</h4>
                            <div class="loot-items-grid">
                                ${lootTable.loot.map(item => `
                                    <div class="loot-item-card">
                                        <div class="loot-item-header">
                                            <div class="loot-item-name">${item.name || getItemName(item.itemId)}</div>
                                            <div class="loot-item-badge">${formatPercentage(item.odds)}</div>
                                        </div>
                                        <div class="loot-item-details">
                                            <div class="loot-amount">${item.amount}× (ID: ${item.itemId})</div>
                                            ${item.isIOU ? '<div class="loot-iou-tag">IOU</div>' : ''}
                                            <div class="loot-odds-bar">
                                                <div class="loot-odds-fill" style="width: ${Math.min(100, Math.round(item.odds * 100))}%"></div>
                                            </div>
                                        </div>
                                    </div>
                                `).join('')}
                            </div>
                        </div>
                    ` : ''}
                </div>
                
                <div class="special-loot-section">
                    ${rareLootHtml}
                    ${rootLootHtml}
                    ${treasureMapHtml}
                </div>
            </div>
            
            <div class="details-actions mt-3">
                <button id="analyzeLootTable" class="btn btn-primary">
                    <i class="bi bi-robot"></i> Get Farming Strategy
                </button>
            </div>
        </div>
    `;
    
    // Set up close button
    document.getElementById('closeDetails').addEventListener('click', () => {
        detailsPanel.classList.remove('open');
    });
    
    // Set up AI analysis button
    document.getElementById('analyzeLootTable').addEventListener('click', async () => {
        const analyzeBtn = document.getElementById('analyzeLootTable');
        analyzeBtn.disabled = true;
        analyzeBtn.innerHTML = `<i class="bi bi-hourglass-split"></i> Analyzing...`;
        
        try {
            const insights = await aiAssistant.suggestStrategies('npcloot', lootTable);
            
            // Add insights to the details panel
            const insightsSection = document.createElement('div');
            insightsSection.className = 'ai-insights mt-3';
            insightsSection.innerHTML = `
                <h4><i class="bi bi-lightbulb"></i> Farming Strategy</h4>
                <div class="insights-content">${marked.parse(insights)}</div>
            `;
            
            // Replace the button with the insights
            document.querySelector('.details-actions').replaceWith(insightsSection);
        } catch (error) {
            console.error("Error getting AI insights:", error);
            analyzeBtn.innerHTML = `<i class="bi bi-exclamation-triangle"></i> Error analyzing loot table`;
            setTimeout(() => {
                analyzeBtn.disabled = false;
                analyzeBtn.innerHTML = `<i class="bi bi-robot"></i> Get Farming Strategy`;
            }, 2000);
        }
    });
}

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
    
    // Special handling for NPC loot tables
    if (dataStore.currentSource === 'npcloot') {
        renderNpcLootTablesView(data, resultsContainer);
        return;
    }
    
    // ... existing conditions for other data types ...
    // ... existing code ...
}