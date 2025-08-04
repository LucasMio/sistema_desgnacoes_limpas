// Variáveis globais
let people = []; // Array de objetos para pessoas
let classes = [
    { name: "Ancião", importance: 3 },
    { name: "Servo Ministerial", importance: 2 },
    { name: "Publicador Batizado", importance: 1 }
];
let nextPersonId = 1;

let personDesignationCounts = {}; // { pessoaId: count, ... }
let lastMonthDesignations = {}; // Para compensação

// NOVO: Definição das funções para CADA tipo de designação com um ID único e defaultPeople
const designationFunctions = {
    'audio-video': [
        { id: 'av-principal', name: "Áudio/Vídeo", permissionType: "audioVideo", defaultPeople: 2 }
    ],
    'designacoes-mecanicas': [
        { id: 'mec-indicadores', name: "INDICADORES", permissionType: "mecanicas", defaultPeople: 2 },
        { id: 'mec-leitor', name: "LEITOR", permissionType: "mecanicas", defaultPeople: 1 },
        { id: 'mec-microfone', name: "MICROFONE VOLANTE", permissionType: "mecanicas", defaultPeople: 2 }
    ],
    'designacoes-partes': [
        { id: 'part-indicadores', name: "INDICADORES", permissionType: "partes", defaultPeople: 2 },
        { id: 'part-leitor', name: "LEITORES", permissionType: "partes", defaultPeople: 1 },
        { id: 'part-microfone', name: "MICROFONES VOLANTES", permissionType: "partes", defaultPeople: 2 }
    ]
};

// Referências aos elementos HTML (alguns podem ser null dependendo da página)
// É crucial verificar se o elemento existe antes de tentar manipulá-lo.
const personForm = document.getElementById('person-form');
const personNameInput = document.getElementById('person-name');
const personClassSelect = document.getElementById('person-class');
const permAudioVideoCheckbox = document.getElementById('perm-audio-video');
const permMecanicasCheckbox = document.getElementById('perm-mecanicas');
const permPartesCheckbox = document.getElementById('perm-partes');
const personListUl = document.getElementById('person-list');

const startDateInput = document.getElementById('start-date');
const dayOneSelect = document.getElementById('day-one');
const dayTwoSelect = document.getElementById('day-two');
const generateScheduleButton = document.getElementById('generate-schedule');
const scheduleTableBody = document.querySelector('#schedule-table tbody'); // Para Audio/Video
const scheduleOutputDiv = document.getElementById('schedule-output'); // Para Mecanicas e Partes
const functionPeopleConfigsDiv = document.getElementById('function-people-configs'); // Para injetar os inputs de configuração

const headerColorInput = document.getElementById('header-color');
const rowColorInput = document.getElementById('row-color');
const printTableButton = document.getElementById('print-table');
const themeToggleButton = document.getElementById('theme-toggle');

// --- Funções de Inicialização e Persistência ---
function initializeClasses() {
    if (personClassSelect) {
        personClassSelect.innerHTML = '';
        classes.sort((a, b) => b.importance - a.importance).forEach(cls => {
            const option = document.createElement('option');
            option.value = cls.name;
            option.textContent = cls.name;
            personClassSelect.appendChild(option);
        });
    }
}

function loadData() {
    const storedPeople = localStorage.getItem('people');
    if (storedPeople) {
        people = JSON.parse(storedPeople);
        const maxId = people.reduce((max, p) => Math.max(max, p.id), 0);
        nextPersonId = maxId + 1;
    }

    const storedLastMonthCounts = localStorage.getItem('lastMonthDesignationCounts');
    if (storedLastMonthCounts) {
        lastMonthDesignations = JSON.parse(storedLastMonthCounts);
    }
    
    people.forEach(p => {
        if (p.isActive === undefined) {
            p.isActive = true;
        }
        if (p.designationPermissions === undefined) {
            p.designationPermissions = {
                audioVideo: true,
                mecanicas: true,
                partes: true
            };
        }
        if (!personDesignationCounts.hasOwnProperty(p.id)) {
            personDesignationCounts[p.id] = 0;
        }
    });
    for (const id in lastMonthDesignations) {
        if (personDesignationCounts.hasOwnProperty(id)) {
            personDesignationCounts[id] -= lastMonthDesignations[id];
        }
    }

    if (window.location.pathname.includes('gerenciar-pessoas.html')) {
        renderPeopleList();
    }
    renderFunctionConfigInputs(); // NOVO: Carrega as configurações de pessoas por função ao carregar a página de designação
}

function saveData() {
    localStorage.setItem('people', JSON.stringify(people));
    localStorage.setItem('lastMonthDesignationCounts', JSON.stringify(personDesignationCounts));
    // As configurações de função são salvas individualmente via saveFunctionConfigInput()
}

// --- Funções de Tema ---
function loadThemePreference() {
    const savedTheme = localStorage.getItem('theme');
    if (savedTheme === 'dark') {
        document.body.classList.add('dark-theme');
    } else {
        document.body.classList.remove('dark-theme');
    }
}

function toggleTheme() {
    document.body.classList.toggle('dark-theme');
    const currentTheme = document.body.classList.contains('dark-theme') ? 'dark' : 'light';
    localStorage.setItem('theme', currentTheme);
}

// --- Funções de Gerenciamento de Pessoas ---
function renderPeopleList() {
    if (!personListUl) return;

    personListUl.innerHTML = '';
    people.forEach(person => {
        const li = document.createElement('li');
        li.dataset.personId = person.id;
        if (!person.isActive) {
            li.classList.add('inactive');
        }
        li.innerHTML = `
            <div class="person-info">
                <span>ID: ${person.id} - ${person.name} (${person.class})</span>
            </div>
            <div class="permissions-controls">
                <label>
                    <input type="checkbox" 
                           data-person-id="${person.id}" 
                           data-permission-type="audioVideo" 
                           ${person.designationPermissions.audioVideo ? 'checked' : ''}
                           onchange="togglePermission(this)">
                    Áudio e Vídeo
                </label>
                <label>
                    <input type="checkbox" 
                           data-person-id="${person.id}" 
                           data-permission-type="mecanicas" 
                           ${person.designationPermissions.mecanicas ? 'checked' : ''}
                           onchange="togglePermission(this)">
                    Mecânicas
                </label>
                <label>
                    <input type="checkbox" 
                           data-person-id="${person.id}" 
                           data-permission-type="partes" 
                           ${person.designationPermissions.partes ? 'checked' : ''}
                           onchange="togglePermission(this)">
                    Partes
                </label>
            </div>
            <div class="action-buttons">
                <button class="toggle-active-button" onclick="togglePersonActive(${person.id})">
                    ${person.isActive ? 'Desativar' : 'Ativar'}
                </button>
                <button onclick="removePerson(${person.id})">Remover</button>
            </div>
        `;
        personListUl.appendChild(li);
    });
    saveData();
}

function addPerson(event) {
    event.preventDefault();
    const name = personNameInput.value.trim();
    const className = personClassSelect.value;
    const permAudioVideo = permAudioVideoCheckbox.checked;
    const permMecanicas = permMecanicasCheckbox.checked;
    const permPartes = permPartesCheckbox.checked;

    if (name && className) {
        const newPerson = {
            id: nextPersonId++,
            name: name,
            class: className,
            isActive: true,
            designationPermissions: {
                audioVideo: permAudioVideo,
                mecanicas: permMecanicas,
                partes: permPartes
            }
        };
        people.push(newPerson);
        personDesignationCounts[newPerson.id] = 0;
        personNameInput.value = '';
        if (permAudioVideoCheckbox) permAudioVideoCheckbox.checked = true;
        if (permMecanicasCheckbox) permMecanicasCheckbox.checked = true;
        if (permPartesCheckbox) permPartesCheckbox.checked = true;

        renderPeopleList();
        saveData();
    }
}

function togglePermission(checkboxElement) {
    const personId = parseInt(checkboxElement.dataset.personId);
    const permissionType = checkboxElement.dataset.permissionType;
    const isChecked = checkboxElement.checked;

    const person = people.find(p => p.id === personId);
    if (person && person.designationPermissions) {
        person.designationPermissions[permissionType] = isChecked;
        saveData();
    }
}

function removePerson(id) {
    if (confirm('Tem certeza que deseja remover esta pessoa? Todas as suas contagens e permissões serão perdidas.')) {
        people = people.filter(person => person.id !== id);
        delete personDesignationCounts[id];
        delete lastMonthDesignations[id];
        renderPeopleList();
        saveData();
    }
}

function togglePersonActive(id) {
    const person = people.find(p => p.id === id);
    if (person) {
        person.isActive = !person.isActive;
        if (!person.isActive) {
            personDesignationCounts[id] = 0;
            lastMonthDesignations[id] = 0;
        }
        renderPeopleList();
        saveData();
    }
}

// --- Funções Auxiliares para Distribuição Justa ---
function getAvailablePeople(assignedPeopleIds = []) {
    let requiredPermissionType = '';
    const currentPath = window.location.pathname;
    if (currentPath.includes('audio-video.html')) {
        requiredPermissionType = 'audioVideo';
    } else if (currentPath.includes('designacoes-mecanicas.html')) {
        requiredPermissionType = 'mecanicas';
    } else if (currentPath.includes('designacoes-partes.html')) {
        requiredPermissionType = 'partes';
    }

    return people.filter(p => 
        p.isActive && 
        p.designationPermissions[requiredPermissionType] &&
        !assignedPeopleIds.includes(p.id)
    ).sort((a, b) => {
        const countA = personDesignationCounts[a.id] || 0;
        const countB = personDesignationCounts[b.id] || 0;
        if (countA !== countB) return countA - countB;

        const classA = classes.find(c => c.name === a.class);
        const classB = classes.find(c => c.name === b.class);
        return (classB ? classB.importance : 0) - (classA ? classA.importance : 0);
    });
}

// --- Funções de Configuração de Pessoas por Função (NOVAS E MELHORADAS) ---
function getCurrentDesignationTypeFromUrl() {
    const currentPath = window.location.pathname;
    if (currentPath.includes('audio-video.html')) {
        return 'audio-video';
    } else if (currentPath.includes('designacoes-mecanicas.html')) {
        return 'designacoes-mecanicas';
    } else if (currentPath.includes('designacoes-partes.html')) {
        return 'designacoes-partes';
    }
    return null; // Não está em uma página de designação
}

// Gera os campos de input numéricos para configurar o número de pessoas por função
function renderFunctionConfigInputs() {
    if (!functionPeopleConfigsDiv) return; // Só executa se o div existir

    const currentType = getCurrentDesignationTypeFromUrl();
    const functionsForPage = designationFunctions[currentType];

    if (!currentType || !functionsForPage || functionsForPage.length === 0) {
        functionPeopleConfigsDiv.innerHTML = '<p>Nenhuma função específica para configurar nesta página.</p>';
        return;
    }

    let html = '';
    functionsForPage.forEach(func => {
        // Tenta carregar o valor salvo, senão usa o defaultPeople
        const savedValue = localStorage.getItem(`people-${currentType}-${func.id}`);
        const defaultValue = savedValue !== null ? parseInt(savedValue, 10) : func.defaultPeople;

        html += `
            <div class="function-config-item">
                <label for="config-${func.id}">${func.name}:</label>
                <input type="number" id="config-${func.id}" min="1" value="${defaultValue}" 
                       data-function-id="${func.id}" onchange="saveFunctionConfigInput(this)">
            </div>
        `;
    });
    functionPeopleConfigsDiv.innerHTML = html;
}

// Salva o valor de um input de configuração de função no localStorage
function saveFunctionConfigInput(inputElement) {
    const currentType = getCurrentDesignationTypeFromUrl();
    const functionId = inputElement.dataset.functionId;
    let value = parseInt(inputElement.value, 10);

    if (isNaN(value) || value < 1) { // Garante que o valor é um número válido e positivo
        value = 1; // Define um valor mínimo padrão para evitar problemas
        inputElement.value = 1; // Atualiza o input para o valor mínimo
    }

    if (currentType && functionId) {
        localStorage.setItem(`people-${currentType}-${functionId}`, value);
    }
}


// --- Funções de Geração de Tabela ---
function getDatesForMonth(year, month, selectedDay1, selectedDay2) {
    const dates = [];
    let date = new Date(year, month, 1);
    const day1 = parseInt(selectedDay1);
    const day2 = parseInt(selectedDay2);

    if (day1 === day2) {
        alert('Por favor, selecione dois dias da semana diferentes para as designações.');
        return [];
    }

    while (date.getMonth() === month) {
        const currentDayOfWeek = date.getDay();
        if (currentDayOfWeek === day1 || currentDayOfWeek === day2) {
             dates.push(new Date(date));
        }
        date.setDate(date.getDate() + 1);
    }
    return dates;
}

function generateSchedule() {
    if (!startDateInput || !dayOneSelect || !dayTwoSelect || (!scheduleTableBody && !scheduleOutputDiv)) {
        console.log("Página atual não é uma página de designação. Ignorando geração de tabela.");
        return;
    }

    const selectedMonth = startDateInput.value;
    if (!selectedMonth) {
        alert('Por favor, selecione o mês e o ano.');
        return;
    }
    const [year, month] = selectedMonth.split('-').map(Number);

    const dayOne = dayOneSelect.value;
    const dayTwo = dayTwoSelect.value;

    const dates = getDatesForMonth(year, month - 1, dayOne, dayTwo);
    if (dates.length === 0) {
        if (scheduleTableBody) {
            scheduleTableBody.innerHTML = `<tr><td colspan="3" style="text-align: center;">Nenhuma data válida encontrada com os dias da semana selecionados no mês.</td></tr>`;
        } else if (scheduleOutputDiv) {
            scheduleOutputDiv.innerHTML = `<p class="no-designations">Nenhuma data válida encontrada com os dias da semana selecionados no mês.</p>`;
        }
        return;
    }

    people.forEach(p => {
        if (!personDesignationCounts.hasOwnProperty(p.id)) {
            personDesignationCounts[p.id] = 0;
        }
    });
    lastMonthDesignations = {};
    Object.keys(personDesignationCounts).forEach(id => {
        lastMonthDesignations[id] = 0;
    });

    const currentType = getCurrentDesignationTypeFromUrl();

    if (!currentType || !designationFunctions[currentType]) {
        console.error('Tipo de designação não reconhecido ou sem funções definidas.');
        return;
    }

    // Lógica para páginas com layout de agrupamento (Mecânicas e Partes)
    if (currentType === 'designacoes-partes' || currentType === 'designacoes-mecanicas') {
        generateGroupedSchedule(dates, currentType);
    } 
    // Lógica para Áudio/Vídeo (tabela padrão)
    else if (currentType === 'audio-video' && scheduleTableBody) {
        generateStandardSchedule(dates, currentType);
    }

    saveData(); // Salva as contagens do mês atual para o próximo ciclo
}

// Função para gerar o layout de tabela padrão (usado por Audio/Video)
function generateStandardSchedule(dates, currentDesignationType) {
    scheduleTableBody.innerHTML = '';

    const functionsToAssign = designationFunctions[currentDesignationType];
    const mainFunction = functionsToAssign[0]; // Para o layout padrão, pegamos a primeira função

    // NOVO: Lê o número de pessoas do input específico da função
    const peoplePerDesignationInputForAV = document.getElementById(`config-${mainFunction.id}`);
    const peoplePerDesignation = peoplePerDesignationInputForAV 
        ? parseInt(peoplePerDesignationInputForAV.value, 10) 
        : mainFunction.defaultPeople; // Fallback para default se não encontrar input

    if (isNaN(peoplePerDesignation) || peoplePerDesignation < 1) {
        alert('Número de pessoas por designação inválido para ' + mainFunction.name + '. Usando ' + mainFunction.defaultPeople + ' como padrão.');
        scheduleTableBody.innerHTML = `<tr><td colspan="3" style="text-align: center;">Configuração de pessoas inválida.</td></tr>`;
        return;
    }

    const activeAndPermittedPeople = people.filter(p => p.isActive && p.designationPermissions[mainFunction.permissionType]);
    if (activeAndPermittedPeople.length < peoplePerDesignation) {
        alert(`Você precisa de pelo menos ${peoplePerDesignation} pessoas ATIVAS e PERMITIDAS para esta designação. Atualmente você tem ${activeAndPermittedPeople.length}.`);
        scheduleTableBody.innerHTML = `<tr><td colspan="3" style="text-align: center;">Não há pessoas suficientes ativas e permitidas.</td></tr>`;
        return;
    }

    dates.forEach(date => {
        const assignedPeopleForThisDay = [];
        let availablePeopleForThisDesignation = getAvailablePeople(assignedPeopleForThisDay); 

        for (let i = 0; i < peoplePerDesignation; i++) {
            if (availablePeopleForThisDesignation.length === 0) {
                console.warn(`Não há pessoas ativas e permitidas suficientes para preencher todas as ${peoplePerDesignation} vagas para esta data: ${date.toLocaleDateString()} na função ${mainFunction.name}.`);
                break;
            }

            const chosenPerson = availablePeopleForThisDesignation[0];
            assignedPeopleForThisDay.push(chosenPerson.id);
            personDesignationCounts[chosenPerson.id]++;
            lastMonthDesignations[chosenPerson.id] = (lastMonthDesignations[chosenPerson.id] || 0) + 1;

            availablePeopleForThisDesignation = getAvailablePeople(assignedPeopleForThisDay);
        }
        
        const formattedDate = date.toLocaleDateString('pt-BR', { weekday: 'long', day: '2-digit', month: '2-digit', year: 'numeric' });
        const designatedNames = assignedPeopleForThisDay.length > 0
            ? assignedPeopleForThisDay.map(id => people.find(p => p.id === id)?.name || `ID ${id} (Removido)`).join(', ')
            : 'VAGO (Sem pessoas aptas)';

        const row = scheduleTableBody.insertRow();
        row.insertCell().textContent = formattedDate;
        row.insertCell().textContent = designatedNames;
        row.insertCell().textContent = mainFunction.name;
    });

    if (dates.length === 0 && scheduleTableBody.rows.length === 0) {
        const row = scheduleTableBody.insertRow();
        const cell = row.insertCell();
        cell.colSpan = 3;
        cell.textContent = 'Nenhuma data válida encontrada com os dias da semana selecionados no mês.';
        cell.style.textAlign = 'center';
    }
}


// Função para gerar o layout agrupado (usado por Mecanicas e Partes)
function generateGroupedSchedule(dates, currentDesignationType) {
    scheduleOutputDiv.innerHTML = '';
    const daysOfWeek = ["Domingo", "Segunda-feira", "Terça-feira", "Quarta-feira", "Quinta-feira", "Sexta-feira", "Sábado"];

    const functionsToAssign = designationFunctions[currentDesignationType];
    if (!functionsToAssign || functionsToAssign.length === 0) {
        console.error('Nenhuma função definida para este tipo de designação agrupada:', currentDesignationType);
        scheduleOutputDiv.innerHTML = `<p class="no-designations">Erro: Nenhuma função definida para este tipo de designação.</p>`;
        return;
    }

    const groupedByDay = {};
    dates.forEach(date => {
        const dayOfWeekIndex = date.getDay();
        const dayName = daysOfWeek[dayOfWeekIndex];
        const formattedDate = date.toLocaleDateString('pt-BR', { day: '2-digit', month: '2-digit' });
        
        if (!groupedByDay[dayName]) {
            groupedByDay[dayName] = [];
        }
        groupedByDay[dayName].push({ date: formattedDate, fullDate: date });
    });

    for (const dayName in groupedByDay) {
        const dayBlock = document.createElement('div');
        dayBlock.classList.add('day-block');
        dayBlock.innerHTML = `<h3>${dayName.toUpperCase()}</h3>`;
        
        // Atribui pessoas para cada função em cada data deste dia da semana
        functionsToAssign.forEach(func => {
            const functionItem = document.createElement('div');
            functionItem.classList.add('function-item');
            functionItem.innerHTML = `<h4>${func.name}</h4><ul></ul>`;
            const ul = functionItem.querySelector('ul');

            // NOVO: Lê o número de pessoas do input específico da função
            const peopleForThisFunctionInput = document.getElementById(`config-${func.id}`);
            const peopleRequired = peopleForThisFunctionInput 
                ? parseInt(peopleForThisFunctionInput.value, 10) 
                : func.defaultPeople; // Fallback para default

            if (isNaN(peopleRequired) || peopleRequired < 1) {
                ul.innerHTML = `<li><span style="color:red;">Configuração inválida para ${func.name}. Usando ${func.defaultPeople} pessoa(s).</span></li>`;
                dayBlock.appendChild(functionItem);
                return; // Vai para a próxima função se a configuração for inválida
            }

            // Verifica se há pessoas ativas e permitidas para esta função
            const activeAndPermittedForThisFunction = people.filter(p => p.isActive && p.designationPermissions[func.permissionType]);
            if (activeAndPermittedForThisFunction.length < peopleRequired) {
                 ul.innerHTML = `<li><span style="color:red;">Não há ${peopleRequired} pessoa(s) apta(s) para ${func.name}. Disponíveis: ${activeAndPermittedForThisFunction.length}</span></li>`;
                 dayBlock.appendChild(functionItem);
                 return; // Vai para a próxima função
            }

            groupedByDay[dayName].forEach(dateInfo => {
                const assignedPeopleForThisFunction = [];
                let availablePeopleForThisFunction = getAvailablePeople(assignedPeopleForThisFunction); 

                for (let i = 0; i < peopleRequired; i++) {
                    if (availablePeopleForThisFunction.length === 0) {
                        console.warn(`Não há pessoas ativas e permitidas suficientes para preencher todas as vagas para ${func.name} em ${dateInfo.date}.`);
                        break; 
                    }

                    const chosenPerson = availablePeopleForThisFunction[0];
                    assignedPeopleForThisFunction.push(chosenPerson.id);
                    personDesignationCounts[chosenPerson.id]++;
                    lastMonthDesignations[chosenPerson.id] = (lastMonthDesignations[chosenPerson.id] || 0) + 1;

                    availablePeopleForThisFunction = getAvailablePeople(assignedPeopleForThisFunction);
                }
                
                const designatedNames = assignedPeopleForThisFunction.length > 0
                    ? assignedPeopleForThisFunction.map(id => people.find(p => p.id === id)?.name || `ID ${id} (Removido)`).join(' - ')
                    : 'VAGO (Sem pessoas aptas)';
                
                const li = document.createElement('li');
                li.innerHTML = `<strong>${dateInfo.date}</strong> ${designatedNames}`;
                ul.appendChild(li);
            });
            dayBlock.appendChild(functionItem);
        });

        scheduleOutputDiv.appendChild(dayBlock);
    }

    if (dates.length === 0 && scheduleOutputDiv.children.length === 0) {
        scheduleOutputDiv.innerHTML = `<p class="no-designations">Nenhuma data válida encontrada com os dias da semana selecionados no mês.</p>`;
    }
}


// --- Funções de Personalização (iguais) ---
function applyColors() {
    if (headerColorInput) {
        document.documentElement.style.setProperty('--header-bg-color', headerColorInput.value);
    }
    if (rowColorInput) {
        document.documentElement.style.setProperty('--row-even-bg-color', rowColorInput.value);
    }
}

// --- Event Listeners ---
document.addEventListener('DOMContentLoaded', () => {
    initializeClasses();
    loadData(); // Carrega dados e chama renderFunctionConfigInputs
    applyColors();
    loadThemePreference();

    if (personForm) {
        personForm.addEventListener('submit', addPerson);
    }
    
    if (generateScheduleButton) {
        generateScheduleButton.addEventListener('click', generateSchedule);
    }

    if (headerColorInput) {
        headerColorInput.addEventListener('input', applyColors);
    }
    if (rowColorInput) {
        rowColorInput.addEventListener('input', applyColors);
    }
    if (printTableButton) {
        printTableButton.addEventListener('click', () => {
            window.print();
        });
    }

    if (themeToggleButton) {
        themeToggleButton.addEventListener('click', toggleTheme);
    }
});