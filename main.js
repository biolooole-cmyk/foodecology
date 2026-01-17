// Advanced Ecosystem Simulation - Ecological Food Chains and Laws of Nature
// STEM-grade educational simulation with food webs, trophic cascades, and ecological laws
// All UI text is in Ukrainian

class EcosystemSimulation {
    constructor() {
        this.canvas = document.getElementById('simulation-canvas');
        this.ctx = this.canvas.getContext('2d');
        this.graphCanvas = document.getElementById('graph-canvas');
        this.graphCtx = this.graphCanvas.getContext('2d');
        this.pyramidCanvas = document.getElementById('pyramid-canvas');
        this.pyramidCtx = this.pyramidCanvas.getContext('2d');
        
        this.setupCanvas();
        this.setupEventListeners();
        this.initializeSimulation();
        this.setupTheme();
        this.animationFrame();
    }

    setupCanvas() {
        const container = this.canvas.parentElement;
        const resizeCanvas = () => {
            this.canvas.width = container.clientWidth;
            this.canvas.height = container.clientHeight;
            this.graphCanvas.width = container.clientWidth;
            this.graphCanvas.height = 200;
            this.pyramidCanvas.width = container.clientWidth;
            this.pyramidCanvas.height = 200;
        };
        resizeCanvas();
        window.addEventListener('resize', resizeCanvas);
    }

    setupTheme() {
        const themeToggle = document.getElementById('theme-toggle');
        const currentTheme = localStorage.getItem('theme') || 'light';
        document.documentElement.setAttribute('data-theme', currentTheme);
        
        themeToggle.addEventListener('click', () => {
            const current = document.documentElement.getAttribute('data-theme');
            const newTheme = current === 'dark' ? 'light' : 'dark';
            document.documentElement.setAttribute('data-theme', newTheme);
            localStorage.setItem('theme', newTheme);
        });
    }

    setupEventListeners() {
        // Ecosystem selector
        document.getElementById('ecosystem-select').addEventListener('change', () => {
            if (!this.isRunning) {
                this.updateFeedback('Змінено тип екосистеми. Налаштуйте параметри та запустіть симуляцію.');
            }
        });

        // All sliders
        const sliderConfigs = [
            { id: 'producers1', format: (v) => v },
            { id: 'producers2', format: (v) => v },
            { id: 'herbivores1', format: (v) => v },
            { id: 'herbivores2', format: (v) => v },
            { id: 'predators1', format: (v) => v },
            { id: 'predators2', format: (v) => v },
            { id: 'water', format: (v) => v < 30 ? 'Посуха' : v < 70 ? 'Низький' : 'Норма' },
            { id: 'climate', format: (v) => v < 30 ? 'Холодний' : v < 70 ? 'Помірний' : 'Спекотний' },
            { id: 'pollution', format: (v) => `${v}%` },
            { id: 'human-activity', format: (v) => v < -20 ? 'Відновлення' : v > 20 ? 'Руйнування' : 'Нейтрально' }
        ];

        sliderConfigs.forEach(config => {
            const sliderEl = document.getElementById(`${config.id}-slider`);
            const valueEl = document.getElementById(`${config.id}-value`);
            
            if (sliderEl && valueEl) {
                sliderEl.addEventListener('input', (e) => {
                    const value = parseInt(e.target.value);
                    valueEl.textContent = config.format(value);
                    if (!this.isRunning) {
                        this.updateSimulationParams();
                    }
                });
            }
        });

        // Pyramid tabs
        document.querySelectorAll('.pyramid-tab').forEach(tab => {
            tab.addEventListener('click', () => {
                document.querySelectorAll('.pyramid-tab').forEach(t => t.classList.remove('active'));
                tab.classList.add('active');
                this.currentPyramidType = tab.dataset.pyramid;
                this.updatePyramid();
            });
        });
        this.currentPyramidType = 'energy';

        // Buttons
        document.getElementById('start-btn').addEventListener('click', () => this.start());
        document.getElementById('pause-btn').addEventListener('click', () => this.pause());
        document.getElementById('reset-btn').addEventListener('click', () => this.reset());
    }

    initializeSimulation() {
        this.isRunning = false;
        this.isPaused = false;
        this.year = 0;
        this.history = [];
        this.delayedResponses = {
            producers: [],
            herbivores: [],
            predators: []
        };
        
        // Initialize species with food web relationships
        this.species = {
            producers: [
                { name: 'Трави/Водорості', population: 40, energy: 100, biomass: 1.0, color: '#4CAF50' },
                { name: 'Кущі/Фітопланктон', population: 30, energy: 100, biomass: 1.2, color: '#66BB6A' }
            ],
            herbivores: [
                { name: 'Дрібні травоїдні', population: 25, energy: 0, biomass: 0.5, color: '#FFC107', 
                  feedsOn: [0, 1], efficiency: 0.12 },
                { name: 'Великі травоїдні', population: 15, energy: 0, biomass: 2.0, color: '#FFB300',
                  feedsOn: [0, 1], efficiency: 0.10 }
            ],
            predators: [
                { name: 'Дрібні хижаки', population: 12, energy: 0, biomass: 0.8, color: '#F44336',
                  feedsOn: [0, 1], efficiency: 0.11 },
                { name: 'Великі хижаки', population: 5, energy: 0, biomass: 3.0, color: '#D32F2F',
                  feedsOn: [0, 1], efficiency: 0.09 }
            ]
        };

        this.updateSimulationParams();
        this.draw();
        this.updateGraph();
        this.updatePyramid();
    }

    updateSimulationParams() {
        this.ecosystemType = document.getElementById('ecosystem-select').value;
        
        // Update species populations from sliders
        this.species.producers[0].population = parseInt(document.getElementById('producers1-slider').value);
        this.species.producers[1].population = parseInt(document.getElementById('producers2-slider').value);
        this.species.herbivores[0].population = parseInt(document.getElementById('herbivores1-slider').value);
        this.species.herbivores[1].population = parseInt(document.getElementById('herbivores2-slider').value);
        this.species.predators[0].population = parseInt(document.getElementById('predators1-slider').value);
        this.species.predators[1].population = parseInt(document.getElementById('predators2-slider').value);
        
        this.waterLevel = parseInt(document.getElementById('water-slider').value);
        this.climateLevel = parseInt(document.getElementById('climate-slider').value);
        this.pollutionLevel = parseInt(document.getElementById('pollution-slider').value);
        this.humanActivity = parseInt(document.getElementById('human-activity-slider').value);
        
        // Calculate carrying capacity based on environmental factors
        this.calculateCarryingCapacity();
    }

    calculateCarryingCapacity() {
        const baseCapacity = 200;
        const waterFactor = this.waterLevel / 100;
        const climateFactor = 1 - Math.abs(this.climateLevel - 50) / 100; // Optimal at 50
        const pollutionFactor = 1 - (this.pollutionLevel / 100);
        const humanFactor = 1 + (this.humanActivity / 200); // Positive = restoration, negative = destruction
        
        this.carryingCapacity = Math.round(
            baseCapacity * waterFactor * climateFactor * pollutionFactor * humanFactor
        );
    }

    start() {
        if (this.isRunning) return;
        
        this.updateSimulationParams();
        this.isRunning = true;
        this.isPaused = false;
        this.year = 0;
        this.history = [];
        this.delayedResponses = {
            producers: [],
            herbivores: [],
            predators: []
        };

        // Reset species energy
        this.species.producers.forEach(s => s.energy = 100);
        this.species.herbivores.forEach(s => s.energy = 0);
        this.species.predators.forEach(s => s.energy = 0);

        document.getElementById('start-btn').disabled = true;
        document.getElementById('pause-btn').disabled = false;
        
        this.updateFeedback('Симуляцію запущено! Спостерігайте за динамікою екосистеми та екологічними законами.');
        this.simulate();
    }

    pause() {
        this.isPaused = !this.isPaused;
        document.getElementById('pause-btn').textContent = this.isPaused ? '▶ Продовжити' : '⏸ Пауза';
    }

    reset() {
        this.isRunning = false;
        this.isPaused = false;
        this.year = 0;
        this.history = [];
        
        document.getElementById('start-btn').disabled = false;
        document.getElementById('pause-btn').disabled = true;
        document.getElementById('pause-btn').textContent = '⏸ Пауза';
        document.getElementById('year-value').textContent = '0';
        
        this.initializeSimulation();
        this.updateFeedback('Налаштуйте параметри та запустіть симуляцію для початку дослідження.');
    }

    simulate() {
        if (!this.isRunning || this.isPaused) return;

        this.year++;
        document.getElementById('year-value').textContent = this.year;

        // Update environmental factors (can change during simulation)
        this.updateSimulationParams();

        // Calculate energy production with limiting factors
        this.calculateEnergyProduction();

        // Energy transfer through food web (10% rule with variations)
        this.calculateEnergyTransfer();

        // Population dynamics with delayed responses and carrying capacity
        this.updatePopulations();

        // Detect trophic cascades
        this.detectTrophicCascades();

        // Record history
        const totalProducers = this.species.producers.reduce((sum, s) => sum + s.population, 0);
        const totalHerbivores = this.species.herbivores.reduce((sum, s) => sum + s.population, 0);
        const totalPredators = this.species.predators.reduce((sum, s) => sum + s.population, 0);

        this.history.push({
            year: this.year,
            producers: totalProducers,
            herbivores: totalHerbivores,
            predators: totalPredators,
            energyProducers: this.species.producers[0].energy,
            energyHerbivores: this.species.herbivores[0].energy,
            energyPredators: this.species.predators[0].energy,
            biomassProducers: this.species.producers.reduce((sum, s) => sum + s.population * s.biomass, 0),
            biomassHerbivores: this.species.herbivores.reduce((sum, s) => sum + s.population * s.biomass, 0),
            biomassPredators: this.species.predators.reduce((sum, s) => sum + s.population * s.biomass, 0),
            carryingCapacity: this.carryingCapacity
        });

        if (this.history.length > 100) {
            this.history.shift();
        }

        // Update UI
        this.updateStats();
        this.updateEnergyBars();
        this.updateLawsIndicators();
        this.updateFeedback(this.generateFeedback());
        this.updateEcosystemHealth();
        this.updateGraph();
        this.updatePyramid();

        // Continue simulation
        setTimeout(() => {
            if (this.isRunning && !this.isPaused) {
                this.simulate();
            }
        }, 800);
    }

    calculateEnergyProduction() {
        const waterFactor = this.waterLevel / 100;
        const climateFactor = 1 - Math.abs(this.climateLevel - 50) / 100;
        const pollutionFactor = 1 - (this.pollutionLevel / 100);
        const humanFactor = 1 + (this.humanActivity / 200);

        // Limiting factor: the minimum determines production
        const limitingFactor = Math.min(waterFactor, climateFactor, pollutionFactor, humanFactor);

        this.species.producers.forEach(producer => {
            const baseEnergy = 100;
            const populationFactor = Math.min(1, producer.population / 50);
            producer.energy = Math.min(100, baseEnergy * limitingFactor * populationFactor);
        });
    }

    calculateEnergyTransfer() {
        // Transfer from producers to herbivores (food web)
        this.species.herbivores.forEach(herbivore => {
            let totalEnergyAvailable = 0;
            
            herbivore.feedsOn.forEach(producerIndex => {
                const producer = this.species.producers[producerIndex];
                const energyFromProducer = producer.energy * producer.population * herbivore.efficiency;
                totalEnergyAvailable += energyFromProducer;
            });

            const energyPerHerbivore = herbivore.population > 0 
                ? totalEnergyAvailable / herbivore.population 
                : 0;
            
            const minEnergy = 5;
            herbivore.energy = Math.min(100, Math.max(0, (energyPerHerbivore / minEnergy) * 10));
        });

        // Transfer from herbivores to predators (food web)
        this.species.predators.forEach(predator => {
            let totalEnergyAvailable = 0;
            
            predator.feedsOn.forEach(herbivoreIndex => {
                const herbivore = this.species.herbivores[herbivoreIndex];
                const energyFromHerbivore = herbivore.energy * herbivore.population * predator.efficiency;
                totalEnergyAvailable += energyFromHerbivore;
            });

            const energyPerPredator = predator.population > 0 
                ? totalEnergyAvailable / predator.population 
                : 0;
            
            const minEnergy = 5;
            predator.energy = Math.min(100, Math.max(0, (energyPerPredator / minEnergy) * 10));
        });
    }

    updatePopulations() {
        const totalPopulation = 
            this.species.producers.reduce((sum, s) => sum + s.population, 0) +
            this.species.herbivores.reduce((sum, s) => sum + s.population, 0) +
            this.species.predators.reduce((sum, s) => sum + s.population, 0);

        // Carrying capacity constraint
        const capacityFactor = totalPopulation > this.carryingCapacity 
            ? this.carryingCapacity / totalPopulation 
            : 1;

        // Update producers
        this.species.producers.forEach(producer => {
            const growthRate = producer.energy > 50 ? 1.02 : 0.98;
            const newPop = Math.round(producer.population * growthRate * capacityFactor);
            producer.population = Math.max(0, Math.min(200, newPop));
        });

        // Update herbivores with delayed response
        this.species.herbivores.forEach((herbivore, index) => {
            // Store delayed response (average of last 2 years)
            this.delayedResponses.herbivores[index] = this.delayedResponses.herbivores[index] || [];
            this.delayedResponses.herbivores[index].push(herbivore.energy);
            if (this.delayedResponses.herbivores[index].length > 2) {
                this.delayedResponses.herbivores[index].shift();
            }
            
            const avgEnergy = this.delayedResponses.herbivores[index].reduce((a, b) => a + b, 0) / 
                            this.delayedResponses.herbivores[index].length;
            
            const growthRate = avgEnergy > 50 ? 1.05 : avgEnergy > 20 ? 1.0 : 0.95;
            const newPop = Math.round(herbivore.population * growthRate * capacityFactor);
            herbivore.population = Math.max(0, Math.min(100, newPop));
        });

        // Update predators with delayed response
        this.species.predators.forEach((predator, index) => {
            this.delayedResponses.predators[index] = this.delayedResponses.predators[index] || [];
            this.delayedResponses.predators[index].push(predator.energy);
            if (this.delayedResponses.predators[index].length > 2) {
                this.delayedResponses.predators[index].shift();
            }
            
            const avgEnergy = this.delayedResponses.predators[index].reduce((a, b) => a + b, 0) / 
                            this.delayedResponses.predators[index].length;
            
            const growthRate = avgEnergy > 50 ? 1.03 : avgEnergy > 20 ? 1.0 : 0.92;
            const newPop = Math.round(predator.population * growthRate * capacityFactor);
            predator.population = Math.max(0, Math.min(50, newPop));
        });

        // Self-regulation: predator-prey balance
        const totalHerbivores = this.species.herbivores.reduce((sum, s) => sum + s.population, 0);
        const totalPredators = this.species.predators.reduce((sum, s) => sum + s.population, 0);
        
        if (totalPredators > totalHerbivores * 0.3) {
            this.species.herbivores.forEach(herbivore => {
                herbivore.population = Math.max(0, Math.round(herbivore.population * 0.97));
            });
        }

        if (totalHerbivores < totalPredators * 2) {
            this.species.predators.forEach(predator => {
                predator.population = Math.max(0, Math.round(predator.population * 0.95));
            });
        }
    }

    detectTrophicCascades() {
        // Detect if removal of one level causes cascading effects
        const totalProducers = this.species.producers.reduce((sum, s) => sum + s.population, 0);
        const totalHerbivores = this.species.herbivores.reduce((sum, s) => sum + s.population, 0);
        const totalPredators = this.species.predators.reduce((sum, s) => sum + s.population, 0);

        this.trophicCascade = null;
        
        if (totalProducers < 10 && totalHerbivores > 0) {
            this.trophicCascade = 'producers';
        } else if (totalHerbivores < 5 && totalPredators > 0) {
            this.trophicCascade = 'herbivores';
        } else if (totalPredators === 0 && totalHerbivores > 50) {
            this.trophicCascade = 'predators';
        }
    }

    updateLawsIndicators() {
        const laws = {
            trophic: false,
            limiting: false,
            carrying: false,
            cascade: false,
            regulation: false
        };

        // Trophic level law (10% transfer)
        const avgTransfer = this.species.herbivores.reduce((sum, h) => {
            const transfer = h.energy / (this.species.producers[0].energy || 1) * 100;
            return sum + transfer;
        }, 0) / this.species.herbivores.length;
        
        if (avgTransfer > 8 && avgTransfer < 12) {
            laws.trophic = true;
        }

        // Limiting factor law
        const limitingFactor = Math.min(
            this.waterLevel / 100,
            1 - Math.abs(this.climateLevel - 50) / 100,
            1 - (this.pollutionLevel / 100)
        );
        if (limitingFactor < 0.7) {
            laws.limiting = true;
        }

        // Carrying capacity
        const totalPop = 
            this.species.producers.reduce((sum, s) => sum + s.population, 0) +
            this.species.herbivores.reduce((sum, s) => sum + s.population, 0) +
            this.species.predators.reduce((sum, s) => sum + s.population, 0);
        
        if (totalPop > this.carryingCapacity * 0.9) {
            laws.carrying = true;
        }

        // Trophic cascade
        if (this.trophicCascade) {
            laws.cascade = true;
        }

        // Self-regulation
        const totalHerbivores = this.species.herbivores.reduce((sum, s) => sum + s.population, 0);
        const totalPredators = this.species.predators.reduce((sum, s) => sum + s.population, 0);
        const ratio = totalHerbivores > 0 ? totalPredators / totalHerbivores : 0;
        
        if (ratio > 0.1 && ratio < 0.3) {
            laws.regulation = true;
        }

        // Update UI
        document.querySelectorAll('.law-item').forEach(item => {
            const lawType = item.dataset.law;
            if (laws[lawType]) {
                item.classList.add('active');
            } else {
                item.classList.remove('active');
            }
        });
    }

    generateFeedback() {
        const messages = [];

        // Critical collapses
        const totalProducers = this.species.producers.reduce((sum, s) => sum + s.population, 0);
        const totalHerbivores = this.species.herbivores.reduce((sum, s) => sum + s.population, 0);
        const totalPredators = this.species.predators.reduce((sum, s) => sum + s.population, 0);

        if (totalProducers === 0) {
            return '⚠️ КРИТИЧНО: Всі продуценти загинули! Екосистема зруйнована. Порушено закон обмежувального фактора.';
        }

        if (totalHerbivores === 0 && totalPredators > 0) {
            return '⚠️ КРИТИЧНО: Всі травоїдні загинули! Хижаки не мають їжі. Трофічний каскад: екосистема нестабільна.';
        }

        // Trophic cascade warnings
        if (this.trophicCascade === 'producers') {
            messages.push('⚠️ ТРОФІЧНИЙ КАСКАД: Критично мало продуцентів. Це призведе до колапсу всіх трофічних рівнів.');
        } else if (this.trophicCascade === 'herbivores') {
            messages.push('⚠️ ТРОФІЧНИЙ КАСКАД: Критично мало травоїдних. Хижаки загинуть через відсутність їжі.');
        } else if (this.trophicCascade === 'predators') {
            messages.push('⚠️ ТРОФІЧНИЙ КАСКАД: Відсутність хижаків може призвести до надмірного зростання травоїдних.');
        }

        // Limiting factor
        const limitingFactor = Math.min(
            this.waterLevel / 100,
            1 - Math.abs(this.climateLevel - 50) / 100,
            1 - (this.pollutionLevel / 100)
        );
        
        if (limitingFactor < 0.3) {
            messages.push('⚠️ Порушено закон обмежувального фактора: екстремальні умови обмежують всю екосистему.');
        } else if (limitingFactor < 0.7) {
            messages.push('⚠️ Закон обмежувального фактора: деякі умови обмежують ріст екосистеми.');
        }

        // Energy transfer
        const avgTransfer = this.species.herbivores.reduce((sum, h) => {
            const transfer = h.energy / (this.species.producers[0].energy || 1) * 100;
            return sum + transfer;
        }, 0) / this.species.herbivores.length;

        if (avgTransfer > 8 && avgTransfer < 12) {
            messages.push('✅ Закон трофічних рівнів працює правильно: ~10% енергії передається між рівнями.');
        } else {
            messages.push(`Закон трофічних рівнів: передача енергії становить ~${avgTransfer.toFixed(1)}%. Ідеально має бути близько 10%.`);
        }

        // Carrying capacity
        const totalPop = totalProducers + totalHerbivores + totalPredators;
        if (totalPop > this.carryingCapacity * 0.95) {
            messages.push('⚠️ Досягнуто вантажопідйомність екосистеми. Популяції не можуть рости далі.');
        } else if (totalPop > this.carryingCapacity * 0.8) {
            messages.push('Наближення до вантажопідйомності. Популяції зростають повільніше.');
        }

        // Self-regulation
        const ratio = totalHerbivores > 0 ? totalPredators / totalHerbivores : 0;
        if (ratio > 0.1 && ratio < 0.3) {
            messages.push('✅ Екосистема досягла відносної рівноваги. Саморегуляція працює правильно.');
        } else if (ratio > 0.3) {
            messages.push('⚠️ Багато хижаків відносно здобичі. Саморегуляція: популяція травоїдних зменшується.');
        }

        // Human impact
        if (this.humanActivity > 20) {
            messages.push('✅ Діяльність людини сприяє відновленню екосистеми.');
        } else if (this.humanActivity < -20) {
            messages.push('⚠️ Діяльність людини руйнує екосистему. Негативний вплив на всі рівні.');
        }

        return messages.length > 0 ? messages.join(' ') : 'Екосистема функціонує стабільно.';
    }

    updateEcosystemHealth() {
        const totalProducers = this.species.producers.reduce((sum, s) => sum + s.population, 0);
        const totalHerbivores = this.species.herbivores.reduce((sum, s) => sum + s.population, 0);
        const totalPredators = this.species.predators.reduce((sum, s) => sum + s.population, 0);
        
        const health = Math.min(100, Math.max(0,
            (totalProducers / 100) * 40 +
            (totalHerbivores / 50) * 30 +
            (totalPredators / 20) * 30
        ));
        
        document.getElementById('health-value').textContent = `${Math.round(health)}%`;
    }

    updateStats() {
        const totalProducers = this.species.producers.reduce((sum, s) => sum + s.population, 0);
        const totalHerbivores = this.species.herbivores.reduce((sum, s) => sum + s.population, 0);
        const totalPredators = this.species.predators.reduce((sum, s) => sum + s.population, 0);
        
        document.getElementById('stat-producers').textContent = totalProducers;
        document.getElementById('stat-herbivores').textContent = totalHerbivores;
        document.getElementById('stat-predators').textContent = totalPredators;
        document.getElementById('stat-carrying').textContent = this.carryingCapacity;
        
        const avgTransfer = this.species.herbivores.reduce((sum, h) => {
            const transfer = h.energy / (this.species.producers[0].energy || 1) * 100;
            return sum + transfer;
        }, 0) / this.species.herbivores.length;
        
        document.getElementById('stat-efficiency').textContent = `${avgTransfer.toFixed(1)}%`;
    }

    updateEnergyBars() {
        const avgProducerEnergy = this.species.producers.reduce((sum, s) => sum + s.energy, 0) / this.species.producers.length;
        const avgHerbivoreEnergy = this.species.herbivores.reduce((sum, s) => sum + s.energy, 0) / this.species.herbivores.length;
        const avgPredatorEnergy = this.species.predators.reduce((sum, s) => sum + s.energy, 0) / this.species.predators.length;

        const updateBar = (id, value) => {
            const bar = document.getElementById(`energy-${id}`);
            const valueEl = document.getElementById(`energy-${id}-value`);
            const width = Math.max(0, Math.min(100, value));
            bar.style.width = `${width}%`;
            valueEl.textContent = `${Math.round(width)}%`;
        };

        updateBar('producers', avgProducerEnergy);
        updateBar('herbivores', avgHerbivoreEnergy);
        updateBar('predators', avgPredatorEnergy);
    }

    updateFeedback(text) {
        document.getElementById('feedback-text').textContent = text;
    }

    animationFrame() {
        this.draw();
        requestAnimationFrame(() => this.animationFrame());
    }

    draw() {
        const ctx = this.ctx;
        const width = this.canvas.width;
        const height = this.canvas.height;

        ctx.clearRect(0, 0, width, height);
        this.drawEcosystemBackground(ctx, width, height);

        if (!this.isRunning) {
            const populations = {
                producers: this.species.producers.reduce((sum, s) => sum + s.population, 0),
                herbivores: this.species.herbivores.reduce((sum, s) => sum + s.population, 0),
                predators: this.species.predators.reduce((sum, s) => sum + s.population, 0)
            };
            this.drawOrganisms(ctx, width, height, populations);
            return;
        }

        const populations = {
            producers: this.species.producers.reduce((sum, s) => sum + s.population, 0),
            herbivores: this.species.herbivores.reduce((sum, s) => sum + s.population, 0),
            predators: this.species.predators.reduce((sum, s) => sum + s.population, 0)
        };

        this.drawOrganisms(ctx, width, height, populations);
        this.drawEnergyFlow(ctx, width, height);
        this.drawFoodWeb(ctx, width, height);
    }

    drawEcosystemBackground(ctx, width, height) {
        const gradient = ctx.createLinearGradient(0, 0, 0, height);
        
        switch(this.ecosystemType) {
            case 'meadow':
                gradient.addColorStop(0, '#87CEEB');
                gradient.addColorStop(0.3, '#98D8C8');
                gradient.addColorStop(1, '#90EE90');
                break;
            case 'forest':
                gradient.addColorStop(0, '#87CEEB');
                gradient.addColorStop(0.2, '#8B7355');
                gradient.addColorStop(1, '#228B22');
                break;
            case 'pond':
                gradient.addColorStop(0, '#4682B4');
                gradient.addColorStop(0.5, '#5F9EA0');
                gradient.addColorStop(1, '#2F4F4F');
                break;
        }
        
        ctx.fillStyle = gradient;
        ctx.fillRect(0, 0, width, height);

        // Environmental effects
        if (this.pollutionLevel > 30) {
            ctx.fillStyle = `rgba(100, 100, 100, ${this.pollutionLevel / 200})`;
            ctx.fillRect(0, 0, width, height);
        }
    }

    drawOrganisms(ctx, width, height, populations) {
        const centerY = height / 2;
        const spacing = 120;

        // Draw producers
        const producerY = centerY - spacing;
        this.drawTrophicLevel(ctx, width, producerY, populations.producers, '#4CAF50', 'circle', this.species.producers);

        // Draw herbivores
        const herbivoreY = centerY;
        this.drawTrophicLevel(ctx, width, herbivoreY, populations.herbivores, '#FFC107', 'triangle', this.species.herbivores);

        // Draw predators
        const predatorY = centerY + spacing;
        this.drawTrophicLevel(ctx, width, predatorY, populations.predators, '#F44336', 'square', this.species.predators);

        // Labels
        ctx.fillStyle = '#2c3e50';
        ctx.font = 'bold 16px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('Продуценти', width / 2, producerY - 40);
        ctx.fillText('Травоїдні', width / 2, herbivoreY - 40);
        ctx.fillText('Хижаки', width / 2, predatorY - 40);
    }

    drawTrophicLevel(ctx, width, y, totalCount, defaultColor, shape, species) {
        const maxVisible = 40;
        const visibleCount = Math.min(totalCount, maxVisible);
        const spacing = width / (visibleCount + 1);
        const size = Math.max(6, Math.min(12, 250 / visibleCount));

        let drawn = 0;
        species.forEach((spec, specIndex) => {
            const count = Math.min(spec.population, maxVisible - drawn);
            
            for (let i = 0; i < count; i++) {
                const x = spacing * (drawn + 1);
                const offsetX = Math.sin(Date.now() / 500 + drawn + specIndex) * 4;
                const offsetY = Math.cos(Date.now() / 500 + drawn + specIndex) * 4;

                ctx.save();
                ctx.translate(x + offsetX, y + offsetY);

                ctx.fillStyle = spec.color;
                ctx.strokeStyle = '#2c3e50';
                ctx.lineWidth = 1.5;

                switch(shape) {
                    case 'circle':
                        ctx.beginPath();
                        ctx.arc(0, 0, size / 2, 0, Math.PI * 2);
                        ctx.fill();
                        ctx.stroke();
                        break;
                    case 'triangle':
                        ctx.beginPath();
                        ctx.moveTo(0, -size / 2);
                        ctx.lineTo(-size / 2, size / 2);
                        ctx.lineTo(size / 2, size / 2);
                        ctx.closePath();
                        ctx.fill();
                        ctx.stroke();
                        break;
                    case 'square':
                        ctx.fillRect(-size / 2, -size / 2, size, size);
                        ctx.strokeRect(-size / 2, -size / 2, size, size);
                        break;
                }

                ctx.restore();
                drawn++;
            }
        });

        if (totalCount > maxVisible) {
            ctx.fillStyle = '#2c3e50';
            ctx.font = '12px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(`+${totalCount - maxVisible}`, width / 2, y + 30);
        }
    }

    drawEnergyFlow(ctx, width, height) {
        if (!this.isRunning) return;

        const centerY = height / 2;
        const spacing = 120;

        ctx.strokeStyle = '#667eea';
        ctx.fillStyle = '#667eea';
        ctx.lineWidth = 2;

        // Arrow from producers to herbivores
        const startY1 = centerY - spacing + 20;
        const endY1 = centerY - 20;
        this.drawArrow(ctx, width / 2, startY1, width / 2, endY1, 8);
        
        const avgTransfer1 = this.species.herbivores.reduce((sum, h) => {
            const transfer = h.energy / (this.species.producers[0].energy || 1) * 100;
            return sum + transfer;
        }, 0) / this.species.herbivores.length;
        
        ctx.fillStyle = '#2c3e50';
        ctx.font = '11px Arial';
        ctx.textAlign = 'center';
        ctx.fillText(`${avgTransfer1.toFixed(1)}%`, width / 2 + 30, (startY1 + endY1) / 2);

        // Arrow from herbivores to predators
        const startY2 = centerY + 20;
        const endY2 = centerY + spacing - 20;
        this.drawArrow(ctx, width / 2, startY2, width / 2, endY2, 8);
        
        const avgTransfer2 = this.species.predators.reduce((sum, p) => {
            const transfer = p.energy / (this.species.herbivores[0].energy || 1) * 100;
            return sum + transfer;
        }, 0) / this.species.predators.length;
        
        ctx.fillText(`${avgTransfer2.toFixed(1)}%`, width / 2 + 30, (startY2 + endY2) / 2);
    }

    drawFoodWeb(ctx, width, height) {
        if (!this.isRunning) return;

        const centerY = height / 2;
        const spacing = 120;
        
        ctx.strokeStyle = 'rgba(102, 126, 234, 0.3)';
        ctx.lineWidth = 1;

        // Draw food web connections
        this.species.herbivores.forEach((herbivore, hIdx) => {
            herbivore.feedsOn.forEach(producerIdx => {
                const x1 = width / 4 + (producerIdx * width / 4);
                const y1 = centerY - spacing;
                const x2 = width / 4 + (hIdx * width / 4);
                const y2 = centerY;
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
            });
        });

        this.species.predators.forEach((predator, pIdx) => {
            predator.feedsOn.forEach(herbivoreIdx => {
                const x1 = width / 4 + (herbivoreIdx * width / 4);
                const y1 = centerY;
                const x2 = width / 4 + (pIdx * width / 4);
                const y2 = centerY + spacing;
                ctx.beginPath();
                ctx.moveTo(x1, y1);
                ctx.lineTo(x2, y2);
                ctx.stroke();
            });
        });
    }

    drawArrow(ctx, x1, y1, x2, y2, headSize) {
        ctx.beginPath();
        ctx.moveTo(x1, y1);
        ctx.lineTo(x2, y2);
        ctx.stroke();

        const angle = Math.atan2(y2 - y1, x2 - x1);
        ctx.beginPath();
        ctx.moveTo(x2, y2);
        ctx.lineTo(
            x2 - headSize * Math.cos(angle - Math.PI / 6),
            y2 - headSize * Math.sin(angle - Math.PI / 6)
        );
        ctx.lineTo(
            x2 - headSize * Math.cos(angle + Math.PI / 6),
            y2 - headSize * Math.sin(angle + Math.PI / 6)
        );
        ctx.closePath();
        ctx.fill();
    }

    updateGraph() {
        if (this.history.length === 0) {
            this.graphCtx.clearRect(0, 0, this.graphCanvas.width, this.graphCanvas.height);
            return;
        }

        const ctx = this.graphCtx;
        const width = this.graphCanvas.width;
        const height = this.graphCanvas.height;
        const padding = 40;

        ctx.clearRect(0, 0, width, height);

        // Background
        ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--bg-secondary') || '#ffffff';
        ctx.fillRect(0, 0, width, height);

        // Draw axes
        ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue('--border-color') || '#ccc';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(padding, padding);
        ctx.lineTo(padding, height - padding);
        ctx.lineTo(width - padding, height - padding);
        ctx.stroke();

        // Draw grid
        ctx.strokeStyle = getComputedStyle(document.body).getPropertyValue('--border-color') || '#eee';
        for (let i = 1; i < 5; i++) {
            const y = padding + (height - 2 * padding) * (i / 5);
            ctx.beginPath();
            ctx.moveTo(padding, y);
            ctx.lineTo(width - padding, y);
            ctx.stroke();
        }

        // Find max population for scaling
        const maxPop = Math.max(
            ...this.history.map(h => Math.max(h.producers, h.herbivores, h.predators)),
            50
        );

        // Draw lines
        const graphWidth = width - 2 * padding;
        const graphHeight = height - 2 * padding;
        const stepX = graphWidth / (this.history.length - 1 || 1);

        this.drawGraphLine(ctx, this.history, 'producers', '#4CAF50', padding, graphHeight, stepX, maxPop);
        this.drawGraphLine(ctx, this.history, 'herbivores', '#FFC107', padding, graphHeight, stepX, maxPop);
        this.drawGraphLine(ctx, this.history, 'predators', '#F44336', padding, graphHeight, stepX, maxPop);

        // Labels
        ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--text-primary') || '#2c3e50';
        ctx.font = '10px Arial';
        ctx.textAlign = 'center';
        ctx.fillText('Час (роки)', width / 2, height - 5);
        
        ctx.save();
        ctx.translate(15, height / 2);
        ctx.rotate(-Math.PI / 2);
        ctx.textAlign = 'center';
        ctx.fillText('Популяція', 0, 0);
        ctx.restore();

        // Legend
        const legendY = padding + 10;
        const legendItems = [
            { color: '#4CAF50', label: 'Продуценти' },
            { color: '#FFC107', label: 'Травоїдні' },
            { color: '#F44336', label: 'Хижаки' }
        ];
        
        legendItems.forEach((item, i) => {
            ctx.fillStyle = item.color;
            ctx.fillRect(width - 100, legendY + i * 15, 10, 10);
            ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--text-primary') || '#2c3e50';
            ctx.font = '10px Arial';
            ctx.textAlign = 'left';
            ctx.fillText(item.label, width - 85, legendY + i * 15 + 8);
        });
    }

    drawGraphLine(ctx, history, key, color, padding, graphHeight, stepX, maxPop) {
        if (history.length === 0) return;

        ctx.strokeStyle = color;
        ctx.fillStyle = color;
        ctx.lineWidth = 2;
        ctx.beginPath();

        history.forEach((point, i) => {
            const x = padding + i * stepX;
            const y = padding + graphHeight - (point[key] / maxPop) * graphHeight;
            
            if (i === 0) {
                ctx.moveTo(x, y);
            } else {
                ctx.lineTo(x, y);
            }
        });

        ctx.stroke();

        // Draw points
        history.forEach((point, i) => {
            const x = padding + i * stepX;
            const y = padding + graphHeight - (point[key] / maxPop) * graphHeight;
            ctx.beginPath();
            ctx.arc(x, y, 2, 0, Math.PI * 2);
            ctx.fill();
        });
    }

    updatePyramid() {
        if (this.history.length === 0) {
            this.pyramidCtx.clearRect(0, 0, this.pyramidCanvas.width, this.pyramidCanvas.height);
            return;
        }

        const ctx = this.pyramidCtx;
        const width = this.pyramidCanvas.width;
        const height = this.pyramidCanvas.height;
        const padding = 20;
        const pyramidWidth = width - 2 * padding;
        const pyramidHeight = height - 2 * padding;
        const levelHeight = pyramidHeight / 3;

        ctx.clearRect(0, 0, width, height);
        
        // Background
        ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--bg-secondary') || '#ffffff';
        ctx.fillRect(0, 0, width, height);

        const latest = this.history[this.history.length - 1];
        
        let maxValue;
        let values;
        
        switch(this.currentPyramidType) {
            case 'energy':
                maxValue = 100;
                values = [
                    this.species.producers.reduce((sum, s) => sum + s.energy, 0) / this.species.producers.length,
                    this.species.herbivores.reduce((sum, s) => sum + s.energy, 0) / this.species.herbivores.length,
                    this.species.predators.reduce((sum, s) => sum + s.energy, 0) / this.species.predators.length
                ];
                break;
            case 'biomass':
                maxValue = Math.max(latest.biomassProducers, latest.biomassHerbivores, latest.biomassPredators, 100);
                values = [latest.biomassProducers, latest.biomassHerbivores, latest.biomassPredators];
                break;
            case 'population':
                maxValue = Math.max(latest.producers, latest.herbivores, latest.predators, 50);
                values = [latest.producers, latest.herbivores, latest.predators];
                break;
        }

        const colors = ['#4CAF50', '#FFC107', '#F44336'];
        const labels = ['Продуценти', 'Травоїдні', 'Хижаки'];

        // Draw pyramid levels
        for (let i = 0; i < 3; i++) {
            const barWidth = (values[i] / maxValue) * pyramidWidth;
            const x = padding + (pyramidWidth - barWidth) / 2;
            const y = padding + i * levelHeight;

            ctx.fillStyle = colors[i];
            ctx.fillRect(x, y, barWidth, levelHeight - 5);
            
            ctx.strokeStyle = '#2c3e50';
            ctx.lineWidth = 2;
            ctx.strokeRect(x, y, barWidth, levelHeight - 5);

            // Label
            ctx.fillStyle = getComputedStyle(document.body).getPropertyValue('--text-primary') || '#2c3e50';
            ctx.font = 'bold 12px Arial';
            ctx.textAlign = 'center';
            ctx.fillText(labels[i], width / 2, y + levelHeight / 2 + 4);
            
            // Value
            ctx.font = '10px Arial';
            const valueText = this.currentPyramidType === 'energy' 
                ? `${Math.round(values[i])}%`
                : Math.round(values[i]).toString();
            ctx.fillText(valueText, width / 2, y + levelHeight / 2 + 16);
        }
    }
}

// Initialize simulation when page loads
document.addEventListener('DOMContentLoaded', () => {
    new EcosystemSimulation();
});
