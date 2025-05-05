// ... existing code ...

// Render spells view with enhanced UI
function renderSpellsView(data, container) {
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
        card.querySelector('.view-spell-details').addEventListener('click', () => {
            showSpellDetails(spell);
        });
        
        // Add the entire card as clickable
        card.addEventListener('click', (e) => {
            if (!e.target.closest('.view-spell-details')) {
                showSpellDetails(spell);
            }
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

// Modify the renderData function to include the spell view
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
        renderPickpocketView(data, resultsContainer);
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
        case 'map':
            renderMapView(data, resultsContainer);
            break;
    }
}