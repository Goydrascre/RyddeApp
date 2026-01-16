        const taskCatalogue = document.getElementById('taskCatalogue');
        const userCatalogue = document.getElementById('userCatalogue');
        const progressCatalogue = document.getElementById('progressCatalogue');

let selectedTaskId = null;
let selectedProgressId = null;

async function printOutTasks() {
    const response = await fetch('/getTasks');
    const Task = await response.json();
    taskCatalogue.innerHTML = '';

    const actionBoxTask = document.getElementById("taskActionButtons");
    actionBoxTask.innerHTML = ""; // ingen knapper først

    for (let tasks of Task) {
        const div = document.createElement('div');
        div.classList.add("task-item");
        div.textContent = tasks.title + " Points: " + tasks.point_value;

        div.addEventListener('click', () => {
            if (selectedUser.role !== 'adult') return;

            // --- TOGGLE ---
            if (selectedTaskId === tasks.id) {
                selectedTaskId = null;
                removeTaskHighlight();
                actionBoxTask.innerHTML = "";
                return;
            }


            // Flytt highlight til denne
            selectedTaskId = tasks.id;
            removeTaskHighlight();
            div.classList.add("selected");

            // Reset buttons
            actionBoxTask.innerHTML = "";

            // --- ADD BUTTON ---
            const addBtn = document.createElement('button');
            addBtn.textContent = "Add";
            addBtn.addEventListener('click', () => {
                const body = {
                    task_id: tasks.id,
                    user_id: selectedUser.id,
                    aproval_state: 0
                };

                fetch('/addTaskProgress', {
                    method: 'POST',
                    headers: {'Content-Type': 'application/json'},
                    body: JSON.stringify(body)
                }).then(res => {
                    if (res.ok) {
                        console.log("Task progress added!");
                        printOutProgress();
                    }
                });
            });

            // --- DELETE BUTTON ---
            const deleteBtn = document.createElement('button');
            deleteBtn.textContent = "Delete";
            deleteBtn.addEventListener('click', () => {
            console.log(tasks.id)
                fetch(`/deleteTask/${tasks.id}`, {
                    method: 'DELETE'
                }).then(res => {
                    if (res.ok) {
                        console.log("Task deleted!");
                        printOutTasks();
                        printOutProgress();
                    }
                });
            });

            // Legg knappene nederst i listen
            actionBoxTask.appendChild(addBtn);
            actionBoxTask.appendChild(deleteBtn);
        });

        taskCatalogue.appendChild(div);
    }
}

let selectedUser = null;
let allUsers = [];

async function printOutUsers() {
    const response = await fetch('/getUsers');
    allUsers = await response.json();

    userSelect.innerHTML = '';

    for (let user of allUsers) {
        const option = document.createElement('option');
        option.value = user.id;
        option.textContent = user.name;
        userSelect.appendChild(option);
    }
}

document.getElementById("createTaskBtn").addEventListener("click", async () => {
    const title = document.getElementById("taskTitle").value;
    const point_value = document.getElementById("taskPoints").value;

    const task = {
        title: title,
        point_value: point_value
    };
if (selectedUser.role === 'adult'){
    const response = await fetch('/createTask', {
        method: 'POST',
        headers: {"Content-Type": "application/json"},
        body: JSON.stringify(task)
    });
    printOutTasks();
    }
});


userSelect.addEventListener('change', () => {
    const id = userSelect.value;
    selectedUser = allUsers.find(u => u.id == id);
});

async function printOutProgress() {
    const actionBoxProgress = document.getElementById("progressActionButtons");
    actionBoxProgress.innerHTML = ""; 
    const progressCatalogue = document.getElementById('progressCatalogue');
    progressCatalogue.innerHTML = '';

    const response = await fetch('/getProgress');
    const Task_progress = await response.json();

    for (let task_progress of Task_progress) {
        // Hvis aproval_state == 2, hopp over å legge til elementet
        if (task_progress.aproval_state == 2) continue;

        const div = document.createElement('div');
        div.classList.add('progress-item'); // koselig styling

        if (task_progress.aproval_state == 0) {
            div.textContent = `${task_progress.title} / points you'll gain: ${task_progress.point_value}`;
        } else if (task_progress.aproval_state == 1) {
            div.textContent = `${task_progress.title} / points you'll gain: ${task_progress.point_value} awaiting approval`;
        }

        progressCatalogue.appendChild(div);
        
        
        div.classList.add("progress-item");
        progressCatalogue.appendChild(div);

        div.addEventListener('click', () => {
            // Unselect if already selected
            if (selectedProgressId === task_progress.id) {
                selectedProgressId = null;
                removeProgressHighlight();
                actionBoxProgress.innerHTML = "";
                return;
            }
            // Select new progress
            selectedProgressId = task_progress.id;
            removeProgressHighlight();
            div.classList.add("selected");

            actionBoxProgress.innerHTML = "";

            const deleteProgressBtn = document.createElement('button');
            deleteProgressBtn.textContent = "Delete";

            const aproveBtn = document.createElement('button');
            aproveBtn.textContent = "Approve";

            const denyBtn = document.createElement('button');
            denyBtn.textContent = "Deny";

            const reqFinishBtn = document.createElement('button');
            reqFinishBtn.textContent = "finish";

            const finishBtn = document.createElement('button');
            finishBtn.textContent = "finish";

            deleteProgressBtn.addEventListener('click', () => {
                fetch(`/deleteProgress/${task_progress.id}`, {
                    method: 'DELETE'
                }).then(res => {
                    if (res.ok) {
                        console.log("Progress deleted!");
                        printOutProgress(); // refresh the list
                    }
                });
            });
            reqFinishBtn.addEventListener('click', async () => {
                if (!selectedUser?.id) return;

                await fetch(`/reqFinish/${task_progress.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ user_id: selectedUser.id })
                });

                printOutProgress();
            });

            finishBtn.addEventListener('click', async () => {
                if (!selectedUser?.id) return;

                await fetch(`/finish/${task_progress.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ user_id: selectedUser.id })
                });

                printOutProgress();
                loadPoints();
            });

            denyBtn.addEventListener('click', () => {
                fetch(`/deny/${task_progress.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: "completed" })
                })
                printOutProgress();
            });
            aproveBtn.addEventListener('click', () => {
                fetch(`/aprove/${task_progress.id}`, {
                    method: 'PUT',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ status: "completed" })
                })
                printOutProgress();
                loadPoints();
            });
            if (selectedUser.role == 'adult'){
                actionBoxProgress.appendChild(deleteProgressBtn);
                if (task_progress.aproval_state == 1){
                    actionBoxProgress.appendChild(aproveBtn)
                    actionBoxProgress.appendChild(denyBtn)
                }
                else{
                    actionBoxProgress.appendChild(finishBtn)
                }
            }
            else if (task_progress.aproval_state == 0){
                    actionBoxProgress.appendChild(reqFinishBtn);
                }
                }
        );
    }
}
function removeTaskHighlight() {
    document.querySelectorAll('.task-item').forEach(el => {
        el.classList.remove('selected');
    });
}
function removeProgressHighlight() {
    document.querySelectorAll('.progress-item').forEach(el => {
        el.classList.remove('selected');
    });
}
async function loadPoints() {
    const res = await fetch("/api/points");
    const points = await res.json();

    const tbody = document.querySelector("#pointsTable tbody");
    tbody.innerHTML = "";

    points.forEach(row => {
        const tr = document.createElement("tr");
        tr.innerHTML = `
            <td>${row.user_name}</td>
            <td>${row.total_points}</td>
        `;
        tbody.appendChild(tr);
    });
}
        loadPoints();
        printOutTasks();
        printOutUsers();
        printOutProgress();