# Guide d'examen — Clinic Appointment System

---

## 1. Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        CLIENT                                    │
│              (Postman / Browser / Dashboard :8080)               │
└─────────────────────┬───────────────────────────────────────────┘
                      │  REST (HTTP/1.1 + JSON)
                      │  GraphQL (HTTP/1.1 + JSON)
                      ▼
┌─────────────────────────────────────────────────────────────────┐
│                    API GATEWAY  :3000                            │
│         Express.js — REST routes + GraphQL endpoint             │
└──────┬──────────────────┬──────────────────┬────────────────────┘
       │ gRPC             │ gRPC             │ gRPC
       │ HTTP/2+Protobuf  │ HTTP/2+Protobuf  │ HTTP/2+Protobuf
       ▼                  ▼                  ▼
┌────────────┐   ┌─────────────────┐   ┌──────────────────┐
│  Patient   │   │  Appointment    │   │  Notification    │
│  Service   │   │  Service        │   │  Service         │
│  :50051    │   │  :50052         │   │  :50053          │
│            │   │                 │   │                  │
│  SQLite3   │   │  SQLite3        │   │  RxDB (LokiJS)   │
│patients.db │   │appointments.db  │   │notifications.db  │
└────────────┘   └────────┬────────┘   └────────▲─────────┘
                          │                     │
                          │  Kafka Producer      │ Kafka Consumer
                          │  appointment.created │
                          │  appointment.cancelled
                          ▼                     │
                 ┌─────────────────────────────┐│
                 │     KAFKA BROKER  :9092      ││
                 │     Zookeeper     :2181      ││
                 │     (Docker)                 ││
                 └──────────────────────────────┘
```

### Flux d'un rendez-vous (bout en bout)
```
POST /api/appointments
    → API Gateway (REST)
    → Appointment Service (gRPC CreateAppointment)
    → SQLite3 (INSERT)
    → Kafka Producer (topic: appointment.created)
    → Kafka Broker
    → Notification Service Consumer
    → RxDB (INSERT notification)

GET /api/patients/:id/notifications
    → API Gateway (REST)
    → Notification Service (gRPC GetNotificationsByPatient)
    → RxDB (SELECT)
    → Réponse JSON
```

---

## 2. Lancer Kafka avec Docker

### Prérequis
- Docker Desktop installé et démarré

### Commande de lancement
```bash
docker-compose up -d
```

### Vérifier que Kafka tourne
```bash
docker ps
```
Résultat attendu :
```
NAMES             STATUS    PORTS
soa-kafka-1       Up        0.0.0.0:9092->9092/tcp
soa-zookeeper-1   Up        0.0.0.0:2181->2181/tcp
```

### Arrêter Kafka
```bash
docker-compose down
```

### Voir les logs Kafka
```bash
docker logs soa-kafka-1
```

### Contenu du docker-compose.yml
```yaml
version: '3.8'
services:
  zookeeper:
    image: confluentinc/cp-zookeeper:7.4.0
    environment:
      ZOOKEEPER_CLIENT_PORT: 2181
    ports:
      - "2181:2181"

  kafka:
    image: confluentinc/cp-kafka:7.4.0
    depends_on:
      - zookeeper
    ports:
      - "9092:9092"
    environment:
      KAFKA_BROKER_ID: 1
      KAFKA_ZOOKEEPER_CONNECT: zookeeper:2181
      KAFKA_ADVERTISED_LISTENERS: PLAINTEXT://localhost:9092
      KAFKA_OFFSETS_TOPIC_REPLICATION_FACTOR: 1
      KAFKA_AUTO_CREATE_TOPICS_ENABLE: "true"
```

---

## 3. Lancer les services (ordre obligatoire)

```bash
# 1. Kafka (Docker)
docker-compose up -d

# 2. Patient Service
cd patient-service && node src/index.js

# 3. Appointment Service
cd appointment-service && node src/index.js

# 4. Notification Service
cd notification-service && node src/index.js

# 5. API Gateway
cd api-gateway && node src/index.js

# 6. Dashboard (optionnel)
cd client && node serve.js
```

---

## 4. Tester les API avec Postman

### Configuration Postman
- Base URL : `http://localhost:3000`
- Header par défaut : `Content-Type: application/json`

---

### 4.1 Patients

#### Créer un patient
```
POST http://localhost:3000/api/patients
Body (JSON):
{
  "first_name": "Jean",
  "last_name": "Dupont",
  "email": "jean.dupont@email.com",
  "phone": "0612345678",
  "date_of_birth": "1985-03-15"
}
```
Réponse 201 :
```json
{
  "id": "uuid-généré",
  "first_name": "Jean",
  "last_name": "Dupont",
  "email": "jean.dupont@email.com",
  "phone": "0612345678",
  "date_of_birth": "1985-03-15",
  "created_at": "2026-05-18T..."
}
```

#### Lister tous les patients
```
GET http://localhost:3000/api/patients
GET http://localhost:3000/api/patients?limit=10&offset=0
```

#### Consulter un patient
```
GET http://localhost:3000/api/patients/:id
```

#### Modifier un patient
```
PUT http://localhost:3000/api/patients/:id
Body (JSON):
{
  "first_name": "Jean-Pierre",
  "phone": "0698765432"
}
```

#### Supprimer un patient
```
DELETE http://localhost:3000/api/patients/:id
```
Réponse :
```json
{ "success": true, "message": "Patient uuid deleted successfully" }
```

---

### 4.2 Appointments

#### Créer un rendez-vous
```
POST http://localhost:3000/api/appointments
Body (JSON):
{
  "patient_id": "uuid-du-patient",
  "doctor_name": "Dr. Martin",
  "appointment_date": "2026-06-10T09:00:00",
  "reason": "Consultation générale"
}
```
> ⚡ Déclenche automatiquement un événement Kafka `appointment.created`
> et crée une notification dans le Notification Service.

#### Lister tous les rendez-vous
```
GET http://localhost:3000/api/appointments
GET http://localhost:3000/api/appointments?status=scheduled
GET http://localhost:3000/api/appointments?status=cancelled
```

#### Consulter un rendez-vous
```
GET http://localhost:3000/api/appointments/:id
```

#### Annuler un rendez-vous
```
PUT http://localhost:3000/api/appointments/:id/cancel
```
> ⚡ Déclenche automatiquement un événement Kafka `appointment.cancelled`
> et crée une notification d'annulation.

#### Rendez-vous d'un patient
```
GET http://localhost:3000/api/patients/:id/appointments
```

---

### 4.3 Notifications

#### Notifications d'un patient
```
GET http://localhost:3000/api/patients/:id/notifications
```
Réponse :
```json
{
  "notifications": [
    {
      "id": "uuid",
      "patient_id": "uuid",
      "type": "appointment_created",
      "message": "Votre rendez-vous avec Dr. Martin est confirmé pour le 2026-06-10T09:00:00.",
      "appointment_id": "uuid",
      "read": false,
      "created_at": "2026-05-18T..."
    }
  ]
}
```

#### Marquer une notification comme lue
```
PUT http://localhost:3000/api/notifications/:id/read
```

---

### 4.4 GraphQL

```
POST http://localhost:3000/graphql
Body (JSON):
{
  "query": "..."
}
```

#### Requête combinée (cas d'usage principal de GraphQL)
```json
{
  "query": "query { patient(id: \"uuid\") { firstName lastName appointments { doctorName appointmentDate status } notifications { message read } } }"
}
```

#### Créer un patient via GraphQL
```json
{
  "query": "mutation { createPatient(firstName: \"Marie\" lastName: \"Curie\" email: \"marie@test.com\") { id firstName } }"
}
```

---

## 5. Scénario de démonstration complet

### Étape 1 — Créer un patient
```
POST /api/patients
→ Récupérer l'id retourné
```

### Étape 2 — Créer un rendez-vous
```
POST /api/appointments  (avec le patient_id)
→ Kafka publie appointment.created
→ Notification Service crée une notification automatiquement
```

### Étape 3 — Vérifier la notification
```
GET /api/patients/:id/notifications
→ Voir la notification "Votre rendez-vous avec Dr. X est confirmé..."
```

### Étape 4 — Annuler le rendez-vous
```
PUT /api/appointments/:id/cancel
→ Kafka publie appointment.cancelled
→ Nouvelle notification créée automatiquement
```

### Étape 5 — Vérifier les 2 notifications
```
GET /api/patients/:id/notifications
→ 2 notifications : created + cancelled
```

### Étape 6 — Requête GraphQL combinée
```graphql
query {
  patient(id: "uuid") {
    firstName
    lastName
    appointments {
      doctorName
      appointmentDate
      status
    }
    notifications {
      message
      read
    }
  }
}
```

---

## 6. Codes d'erreur gRPC

| Code | Valeur | Situation |
|------|--------|-----------|
| `NOT_FOUND` | 5 | Ressource introuvable |
| `INVALID_ARGUMENT` | 3 | Données manquantes ou invalides |
| `ALREADY_EXISTS` | 6 | Email patient déjà utilisé |
| `INTERNAL` | 13 | Erreur serveur interne |

---

## 7. Topics Kafka

| Topic | Producteur | Consommateur | Déclencheur |
|-------|-----------|-------------|-------------|
| `appointment.created` | Appointment Service | Notification Service | `POST /api/appointments` |
| `appointment.cancelled` | Appointment Service | Notification Service | `PUT /api/appointments/:id/cancel` |

### Message `appointment.created`
```json
{
  "appointmentId": "uuid",
  "patientId": "uuid",
  "doctorName": "Dr. Martin",
  "appointmentDate": "2026-06-10T09:00:00",
  "reason": "Consultation",
  "timestamp": "2026-05-18T10:00:00.000Z"
}
```

### Message `appointment.cancelled`
```json
{
  "appointmentId": "uuid",
  "patientId": "uuid",
  "doctorName": "Dr. Martin",
  "appointmentDate": "2026-06-10T09:00:00",
  "timestamp": "2026-05-18T10:00:00.000Z"
}
```

---

## 8. Ports résumé

| Service | Protocole | Port |
|---------|-----------|------|
| API Gateway | HTTP (REST + GraphQL) | 3000 |
| Patient Service | gRPC | 50051 |
| Appointment Service | gRPC | 50052 |
| Notification Service | gRPC | 50053 |
| Kafka Broker | PLAINTEXT | 9092 |
| Zookeeper | TCP | 2181 |
| Dashboard | HTTP | 8080 |
