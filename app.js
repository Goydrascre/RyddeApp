// Server-bit, setter opp en Express-app
const express = require('express');
const session = require("express-session")
const app = express();
const path = require("path")
const bcrypt = require("bcrypt")

// Databasen
const Database = require('better-sqlite3');
const db = new Database('Rydde.db');

// Serve statiske filer fra public-mappen
app.use(express.static('public'));


function logger(req, res, next) {
    console.log(req.method + " " + req.url);
    next();
}
app.use(logger);

function requireAuth(req, res, next) {
    const isLoggedIn = Boolean(req.session?.user); 

    if (!isLoggedIn) {
        return res.sendFile(path.join(__dirname, "public", "login.html"))
    }

    next()
}

// Legg til body-parsing for skjema/JSON
app.use(express.urlencoded({ extended: false }));
app.use(express.json());

app.use(function (req, res, next){
    const publicPaths = ["/login.html", "/login", "/api/me"]
    const isPublic = publicPaths.includes(req.path)

    if (isPublic) return next()
    return requireAuth(req, res, next)
})

app.use(express.static(path.join(__dirname, "public"), { index: false}))

// Standard rute for å hente index.html AKA startsiden
app.get('/', requireAuth, (req, res) => {
    res.sendFile(__dirname + '/public/index.html');
});
app.get('/index.html', requireAuth, (req, res) => {
    res.sendFile(__dirname + '/public/index.html');
});

// Eksempel på en rute som henter alle meldingene (og hvem som har skrevet disse, samt tidspunkt)
app.get('/getTasks', (req, res) => {
    const Taskrows = db.prepare('SELECT id, title, point_value FROM tasks').all();
    res.json(Taskrows);
});
app.get('/getUsers', (req, res) => {
    const Userrows = db.prepare('SELECT id, name, role FROM Users').all();
    res.json(Userrows);
});
app.get('/getProgress', (req, res) => {
    const Progressrows = db.prepare(`SELECT task_progress.id, task_progress.task_id, task_progress.user_id, task_progress.aproval_state,
         tasks.point_value, tasks.title FROM task_progress JOIN tasks ON task_progress.task_id = tasks.id;`).all();
    res.json(Progressrows);
});
app.get("/api/points", (req, res) => {
    const stmt = db.prepare(`
        SELECT
            users.id AS user_id,
            users.name AS user_name,
            SUM(tasks.point_value) AS total_points
        FROM task_progress
        INNER JOIN users ON task_progress.user_id = users.id
        INNER JOIN tasks ON task_progress.task_id = tasks.id
        WHERE task_progress.aproval_state = 2
        GROUP BY users.id, users.name
        ORDER BY total_points DESC;
    `);

    const data = stmt.all();
    res.json(data);
});

function getUser(username) {
    const sql = db.prepare('SELECT id, name, role, password FROM users WHERE name = ?')
        let user = sql.get(username);
        console.log(user)
        return user 
}
app.post("/login", (req, res) => {
    let username = req.body.username;
    let password = req.body.password;
console.log("fått username og passord", username, password)
const user = getUser(username)
if (!user){
    res.sendFile("/login.html error=invalid")
}

    var ok = bcrypt.compareSync(password, user.password)
    if (!ok) {
        res.sendFile(path.join(__dirname, "public", "login.html"))
    }
    res.sendFile(path.join(__dirname, "public", "index.html"))
})

app.get("/", requireAuth, (req, res) =>{
    res.sendFile(path.join(join(__dirname, "public", "index.html")))
})


// Rute som legger til en melding (klienten sender tid i format YYYY-MM-DD HH:MM:SS)
app.post('/postTasks', requireAuth, (req, res) => {    
    try {
        let { title, point_value } = req.body;
        title = title.toString().trim();
        point_value = point_value.toString().trim();

        console.log('Mottatt Task:', { title, point_value,});

        // Enkle lengdebegrensninger
        // if (person.length > 50) person = person.slice(0, 50);
        // if (melding.length > 1000) melding = melding.slice(0, 1000);

        db.prepare('INSERT INTO Tasks (title, point_value) VALUES (?, ?)')
        .run( title, point_value);

        return res.sendStatus(201); // viktig: avslutt responsen her
    }
    catch (err) {
        console.error('Feil ved innsending av melding:', err);
        return res.status(500).json({ error: 'Kunne ikke lagre melding' });
    }
});

app.post('/postUsers', (req, res) => {    
    try {
        let {name, role} = req.body;
        name = name.toString().trim();
        role = role.toString().trim();

        console.log('Mottatt Bruker:', { name, role,});
        db.prepare('INSERT INTO users (name, role) VALUES (?, ?)')
        .run( name, role);

        return res.sendStatus(201); // viktig: avslutt responsen her
    }
    catch (err) {
        console.error('Feil ved innsending av melding:', err);
        return res.status(500).json({ error: 'Kunne ikke lagre melding' });
    }
});

app.post('/postProgress', requireAuth, (req, res) => {    
    try {
        let {task_id, aproval_state} = req.body;
        task_id = task_id.toString().trim();
        aproval_state = aproval_state.toString().trim();

        console.log('Mottatt Progress:', { task_id, aproval_state,});
        db.prepare('INSERT INTO task_progress (task_id, aproval_state) VALUES (?, ?)')
        .run( task_id, aproval_state);

        return res.sendStatus(201);
    }
    catch (err) {
        console.error('Feil ved innsending av melding:', err);
        return res.status(500).json({ error: 'Kunne ikke lagre melding' });
    }
});
app.post('/addTaskProgress', requireAuth, (req, res) => {
    let { task_id, user_id, aproval_state } = req.body;
    try {
        task_id = task_id?.toString().trim();
        user_id = user_id?.toString().trim();
        aproval_state = aproval_state?.toString().trim();

        const stmt = db.prepare(`
            INSERT INTO task_progress (task_id, user_id, aproval_state) 
            VALUES (?, ?, ?)
        `);

        stmt.run(task_id, user_id, aproval_state);

        return res.sendStatus(201);
    } 
    catch (err) { 
        console.log("DB ERROR:", err); 
        return res.status(500).send("Database error");
    }
});

app.post('/createTask', requireAuth, (req, res) => {
    const { title, point_value } = req.body;

    try {
        const stmt = db.prepare(`
            INSERT INTO tasks (title, point_value)
            VALUES (?, ?)
        `);

        stmt.run(title, point_value);

        res.send("OK");

    } catch (err) {
        console.log("DB ERROR:", err);
        res.status(500).send("Database error");
    }
});
app.delete('/deleteTask/:id', requireAuth, (req, res) => {
    const id = parseInt(req.params.id);

    try {
        // Slett deretter selve tasken
        const info = db.prepare("DELETE FROM tasks WHERE id = ?").run(id);

        if (info.changes === 0) {
            res.status(404).send("Task not found");
        } else {
            res.status(200).send("Deleted");
        }
    } catch (err) {
        console.error(err);
        res.status(500).send("DB error");
    }
});
app.delete('/deleteProgress/:id', requireAuth, (req, res) => {
    const id = parseInt(req.params.id);

    try {
        // Slett deretter selve tasken
        const info = db.prepare("DELETE FROM task_progress WHERE id = ?").run(id);

        if (info.changes === 0) {
            res.status(404).send("Task not found");
        } else {
            res.status(200).send("Deleted");
        }
    } catch (err) {
        console.error(err);
        res.status(500).send("DB error");
    }
});
app.put('/reqFinish/:id', requireAuth, (req, res) => {
    const id = parseInt(req.params.id);
    const { user_id } = req.body;

    try {
        const stmt = db.prepare(
            "UPDATE task_progress SET aproval_state = 1, user_id = ? WHERE id = ?"
        );

        const info = stmt.run(user_id, id);

        if (info.changes === 0) {
            return res.status(404).json({ error: "Not found" });
        }

        return res.json({ message: "ok", changes: info.changes });

    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: err.message });
    }
});

app.put('/finish/:id', (req, res) => {
    const id = parseInt(req.params.id);
    const { user_id } = req.body;

    try {
        const stmt = db.prepare(
            "UPDATE task_progress SET aproval_state = 2, user_id = ? WHERE id = ?"
        );

        const info = stmt.run(user_id, id);

        if (info.changes === 0) {
            return res.status(404).json({ error: "Not found" });
        }

        return res.json({ message: "ok", changes: info.changes });

    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: err.message });
    }
});


app.put('/aprove/:id', (req, res) => {
    console.log("hei")
    const id = parseInt(req.params.id);

    try {
        const stmt = db.prepare(
            "UPDATE task_progress SET aproval_state = 2 WHERE id = ?"
        );
        const info = stmt.run(id);

        if (info.changes === 0) {
            return res.status(404).json({ error: "Not found" });
        }

        return res.json({ message: "ok", changes: info.changes });

    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: err.message });
    }
});
app.put('/deny/:id', (req, res) => {
    console.log("hei")
    const id = parseInt(req.params.id);

    try {
        const stmt = db.prepare(
            "UPDATE task_progress SET aproval_state = 0 WHERE id = ?"
        );
        const info = stmt.run(id);

        if (info.changes === 0) {
            return res.status(404).json({ error: "Not found" });
        }

        return res.json({ message: "ok", changes: info.changes });

    } catch (err) {
        console.error(err);
        return res.status(500).json({ error: err.message });
    }
});

// Åpner en viss port på serveren, og starter serveren
app.listen(6767, () => {
    console.log('Server kjører på http://localhost:6767 LOL');
});