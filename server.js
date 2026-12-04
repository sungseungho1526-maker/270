const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

let rooms = {};

io.on('connection', (socket) => {
    console.log(`플레이어 접속: ${socket.id}`);

    socket.on('createOrJoinRoom', ({ roomCode, maxPlayers, isAiEnabled }) => {
        if (!rooms[roomCode]) {
            rooms[roomCode] = {
                players: {},
                maxPlayers: maxPlayers || 6,
                isAiEnabled: isAiEnabled || false,
                hostId: socket.id
            };
        }

        let room = rooms[roomCode];
        if (Object.keys(room.players).length >= room.maxPlayers) {
            socket.emit('roomFull');
            return;
        }

        socket.join(roomCode);
        room.players[socket.id] = { id: socket.id, x: 240, y: 400, selectedShip: 0, isAi: false, room: roomCode };
        
        io.to(roomCode).emit('updateRoomState', room);
    });

    socket.on('fillAiPlayers', ({ roomCode }) => {
        let room = rooms[roomCode];
        if (!room || room.hostId !== socket.id) return;

        let currentCount = Object.keys(room.players).length;
        let needed = room.maxPlayers - currentCount;

        for (let i = 1; i <= needed; i++) {
            let aiId = `AI_${Math.random().toString(36).substr(2, 5)}`;
            room.players[aiId] = {
                id: aiId,
                x: 80 + (i * 60),
                y: 400,
                selectedShip: 0,
                isAi: true,
                room: roomCode
            };
        }

        io.to(roomCode).emit('updateRoomState', room);
    });

    socket.on('playerMovement', (data) => {
        let room = rooms[data.room];
        if (room && room.players[socket.id]) {
            room.players[socket.id].x = data.x;
            room.players[socket.id].y = data.y;
            room.players[socket.id].selectedShip = data.selectedShip;
            socket.to(data.room).emit('playerMoved', room.players[socket.id]);
        }
    });

    socket.on('disconnect', () => {
        for (let code in rooms) {
            let room = rooms[code];
            if (room.players[socket.id]) {
                delete room.players[socket.id];
                if (Object.keys(room.players).length === 0) {
                    delete rooms[code];
                } else {
                    io.to(code).emit('updateRoomState', room);
                }
                break;
            }
        }
        console.log(`플레이어 퇴장: ${socket.id}`);
    });
});

server.listen(3000, () => { 
    console.log("🚀 서버가 3000번 포트에서 실행 중입니다."); 
});
