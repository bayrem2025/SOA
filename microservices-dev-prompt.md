## Prompt de développement — Clinic Appointment & Prescription System
## Architecture Microservices · Node.js · gRPC · Kafka · REST · GraphQL

---

## Contexte général

Tu es un développeur Node.js expert en architecture microservices. Tu dois développer une application complète de gestion de rendez-vous et notifications pour une clinique médicale simplifiée.

L'application doit respecter strictement l'architecture suivante :
- Un **client** (interface REST/GraphQL)
- Une **API Gateway** (point d'entrée unique)
- Trois **microservices indépendants** communicant via gRPC et Kafka
- Un **broker Kafka**
- Des **bases de données séparées** par microservice

Toute la stack est en **Node.js uniquement**.

---

## Architecture de l'application

```
Client (REST / GraphQL)
        │
        ▼
   API Gateway  ◄──── REST + GraphQL (HTTP/1.1 · JSON)
        │
        ├──── gRPC (HTTP/2 · Protobuf) ──► Patient Service     ──► SQLite3
        ├──── gRPC (HTTP/2 · Protobuf) ──► Appointment Service ──► SQLite3
        └──── gRPC (HTTP/2 · Protobuf) ──► Notification Service ──► RxDB

Appointment Service ──► Kafka ──► Notification Service
```

---

## Microservice 1 — Patient Service

### Responsabilité
Gérer les profils patients : création, consultation, mise à jour, suppression.

### Base de données
**SQLite3** (SQL)

Schéma de la table `patients` :
```sql
CREATE TABLE patients (
  id TEXT PRIMARY KEY,
  first_name TEXT NOT NULL,
  last_name TEXT NOT NULL,
  email TEXT UNIQUE NOT NULL,
  phone TEXT,
  date_of_birth TEXT,
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
```

### Interface gRPC — fichier `patient.proto`

```protobuf
syntax = "proto3";

package patient;

service PatientService {
  rpc CreatePatient (CreatePatientRequest) returns (PatientResponse);
  rpc GetPatient (GetPatientRequest) returns (PatientResponse);
  rpc UpdatePatient (UpdatePatientRequest) returns (PatientResponse);
  rpc DeletePatient (DeletePatientRequest) returns (DeletePatientResponse);
  rpc ListPatients (ListPatientsRequest) returns (ListPatientsResponse);
}

message CreatePatientRequest {
  string first_name = 1;
  string last_name = 2;
  string email = 3;
  string phone = 4;
  string date_of_birth = 5;
}

message GetPatientRequest {
  string id = 1;
}

message UpdatePatientRequest {
  string id = 1;
  string first_name = 2;
  string last_name = 3;
  string phone = 4;
}

message DeletePatientRequest {
  string id = 1;
}

message DeletePatientResponse {
  bool success = 1;
  string message = 2;
}

message ListPatientsRequest {
  int32 limit = 1;
  int32 offset = 2;
}

message ListPatientsResponse {
  repeated PatientResponse patients = 1;
  int32 total = 2;
}

message PatientResponse {
  string id = 1;
  string first_name = 2;
  string last_name = 3;
  string email = 4;
  string phone = 5;
  string date_of_birth = 6;
  string created_at = 7;
}
```

### Port gRPC
`50051`

---

## Microservice 2 — Appointment Service

### Responsabilité
Gérer les rendez-vous : création, annulation, consultation, liste des rendez-vous d'un patient. Publier des événements Kafka à chaque création ou annulation de rendez-vous.

### Base de données
**SQLite3** (SQL)

Schéma de la table `appointments` :
```sql
CREATE TABLE appointments (
  id TEXT PRIMARY KEY,
  patient_id TEXT NOT NULL,
  doctor_name TEXT NOT NULL,
  appointment_date TEXT NOT NULL,
  reason TEXT,
  status TEXT DEFAULT 'scheduled',  -- scheduled | cancelled | completed
  created_at TEXT DEFAULT CURRENT_TIMESTAMP
);
```

### Interface gRPC — fichier `appointment.proto`

```protobuf
syntax = "proto3";

package appointment;

service AppointmentService {
  rpc CreateAppointment (CreateAppointmentRequest) returns (AppointmentResponse);
  rpc GetAppointment (GetAppointmentRequest) returns (AppointmentResponse);
  rpc CancelAppointment (CancelAppointmentRequest) returns (AppointmentResponse);
  rpc ListAppointmentsByPatient (ListAppointmentsByPatientRequest) returns (ListAppointmentsResponse);
  rpc ListAllAppointments (ListAllAppointmentsRequest) returns (ListAppointmentsResponse);
}

message CreateAppointmentRequest {
  string patient_id = 1;
  string doctor_name = 2;
  string appointment_date = 3;
  string reason = 4;
}

message GetAppointmentRequest {
  string id = 1;
}

message CancelAppointmentRequest {
  string id = 1;
}

message ListAppointmentsByPatientRequest {
  string patient_id = 1;
}

message ListAllAppointmentsRequest {
  string status = 1;
}

message ListAppointmentsResponse {
  repeated AppointmentResponse appointments = 1;
}

message AppointmentResponse {
  string id = 1;
  string patient_id = 2;
  string doctor_name = 3;
  string appointment_date = 4;
  string reason = 5;
  string status = 6;
  string created_at = 7;
}
```

### Événements Kafka produits

| Topic | Déclencheur | Contenu du message |
|---|---|---|
| `appointment.created` | Création d'un RDV | `{ appointmentId, patientId, doctorName, appointmentDate, reason }` |
| `appointment.cancelled` | Annulation d'un RDV | `{ appointmentId, patientId, doctorName, appointmentDate }` |

### Port gRPC
`50052`

---

## Microservice 3 — Notification Service

### Responsabilité
Consommer les événements Kafka liés aux rendez-vous et enregistrer des notifications dans la base de données NoSQL. Exposer une interface gRPC permettant de consulter les notifications d'un patient.

### Base de données
**RxDB** (NoSQL)

Collection `notifications` :
```json
{
  "id": "string (primary key)",
  "patient_id": "string",
  "type": "appointment_created | appointment_cancelled",
  "message": "string",
  "appointment_id": "string",
  "read": "boolean (default: false)",
  "created_at": "string (ISO 8601)"
}
```

### Interface gRPC — fichier `notification.proto`

```protobuf
syntax = "proto3";

package notification;

service NotificationService {
  rpc GetNotificationsByPatient (GetNotificationsRequest) returns (NotificationsResponse);
  rpc MarkAsRead (MarkAsReadRequest) returns (NotificationResponse);
}

message GetNotificationsRequest {
  string patient_id = 1;
}

message MarkAsReadRequest {
  string id = 1;
}

message NotificationsResponse {
  repeated NotificationResponse notifications = 1;
}

message NotificationResponse {
  string id = 1;
  string patient_id = 2;
  string type = 3;
  string message = 4;
  string appointment_id = 5;
  bool read = 6;
  string created_at = 7;
}
```

### Topics Kafka consommés

- `appointment.created` → crée une notification de type `appointment_created`
- `appointment.cancelled` → crée une notification de type `appointment_cancelled`

### Messages générés

Lors de la réception d'un événement `appointment.created` :
```
"Votre rendez-vous avec Dr. {doctorName} est confirmé pour le {appointmentDate}."
```

Lors de la réception d'un événement `appointment.cancelled` :
```
"Votre rendez-vous avec Dr. {doctorName} prévu le {appointmentDate} a été annulé."
```

### Port gRPC
`50053`

---

## API Gateway

### Responsabilité
Point d'entrée unique du système. Expose des endpoints REST et GraphQL au client. Communique avec les microservices via gRPC. Ne contient aucune logique métier.

### Port HTTP
`3000`

---

### Endpoints REST

#### Patients

| Méthode | Route | Description | Microservice appelé |
|---|---|---|---|
| `POST` | `/api/patients` | Créer un patient | Patient Service (gRPC CreatePatient) |
| `GET` | `/api/patients` | Lister tous les patients | Patient Service (gRPC ListPatients) |
| `GET` | `/api/patients/:id` | Consulter un patient | Patient Service (gRPC GetPatient) |
| `PUT` | `/api/patients/:id` | Modifier un patient | Patient Service (gRPC UpdatePatient) |
| `DELETE` | `/api/patients/:id` | Supprimer un patient | Patient Service (gRPC DeletePatient) |

#### Appointments

| Méthode | Route | Description | Microservice appelé |
|---|---|---|---|
| `POST` | `/api/appointments` | Créer un rendez-vous | Appointment Service (gRPC CreateAppointment) |
| `GET` | `/api/appointments` | Lister tous les RDV | Appointment Service (gRPC ListAllAppointments) |
| `GET` | `/api/appointments/:id` | Consulter un RDV | Appointment Service (gRPC GetAppointment) |
| `PUT` | `/api/appointments/:id/cancel` | Annuler un RDV | Appointment Service (gRPC CancelAppointment) |
| `GET` | `/api/patients/:id/appointments` | RDV d'un patient | Appointment Service (gRPC ListAppointmentsByPatient) |

#### Notifications

| Méthode | Route | Description | Microservice appelé |
|---|---|---|---|
| `GET` | `/api/patients/:id/notifications` | Notifications d'un patient | Notification Service (gRPC GetNotificationsByPatient) |
| `PUT` | `/api/notifications/:id/read` | Marquer comme lu | Notification Service (gRPC MarkAsRead) |

---

### Schéma GraphQL

```graphql
type Patient {
  id: ID!
  firstName: String!
  lastName: String!
  email: String!
  phone: String
  dateOfBirth: String
  createdAt: String
  appointments: [Appointment]
  notifications: [Notification]
}

type Appointment {
  id: ID!
  patientId: String!
  doctorName: String!
  appointmentDate: String!
  reason: String
  status: String!
  createdAt: String
}

type Notification {
  id: ID!
  patientId: String!
  type: String!
  message: String!
  appointmentId: String!
  read: Boolean!
  createdAt: String
}

type Query {
  patient(id: ID!): Patient
  patients(limit: Int, offset: Int): [Patient]
  appointment(id: ID!): Appointment
  appointments(status: String): [Appointment]
  patientAppointments(patientId: ID!): [Appointment]
  patientNotifications(patientId: ID!): [Notification]
}

type Mutation {
  createPatient(
    firstName: String!
    lastName: String!
    email: String!
    phone: String
    dateOfBirth: String
  ): Patient

  updatePatient(
    id: ID!
    firstName: String
    lastName: String
    phone: String
  ): Patient

  deletePatient(id: ID!): Boolean

  createAppointment(
    patientId: ID!
    doctorName: String!
    appointmentDate: String!
    reason: String
  ): Appointment

  cancelAppointment(id: ID!): Appointment

  markNotificationAsRead(id: ID!): Notification
}
```

**Justification de GraphQL** : Le client peut récupérer en une seule requête le profil complet d'un patient avec ses rendez-vous et ses notifications, en demandant exactement les champs dont il a besoin. Exemple :

```graphql
query {
  patient(id: "abc123") {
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

## Kafka Broker

### Configuration

Utiliser **KafkaJS** pour la production et la consommation des messages.

```
Bootstrap server : localhost:9092
```

### Topics

| Topic | Producteur | Consommateur | Format du message |
|---|---|---|---|
| `appointment.created` | Appointment Service | Notification Service | `{ appointmentId, patientId, doctorName, appointmentDate, reason, timestamp }` |
| `appointment.cancelled` | Appointment Service | Notification Service | `{ appointmentId, patientId, doctorName, appointmentDate, timestamp }` |

### Scénario métier déclenchant les événements

1. Le client crée un rendez-vous via `POST /api/appointments`.
2. L'API Gateway appelle l'Appointment Service en gRPC.
3. L'Appointment Service enregistre le RDV dans SQLite3.
4. L'Appointment Service publie un message sur le topic `appointment.created`.
5. Le Notification Service consomme ce message.
6. Le Notification Service crée une notification dans RxDB.
7. Le client consulte la notification via `GET /api/patients/:id/notifications`.

---

## Structure du projet recommandée

```
/
├── api-gateway/
│   ├── src/
│   │   ├── index.js
│   │   ├── routes/
│   │   │   ├── patients.js
│   │   │   ├── appointments.js
│   │   │   └── notifications.js
│   │   ├── graphql/
│   │   │   ├── schema.js
│   │   │   └── resolvers.js
│   │   └── grpc/
│   │       ├── patientClient.js
│   │       ├── appointmentClient.js
│   │       └── notificationClient.js
│   └── package.json
│
├── patient-service/
│   ├── src/
│   │   ├── index.js
│   │   ├── server.js
│   │   ├── db/
│   │   │   └── database.js
│   │   └── handlers/
│   │       └── patientHandlers.js
│   └── package.json
│
├── appointment-service/
│   ├── src/
│   │   ├── index.js
│   │   ├── server.js
│   │   ├── db/
│   │   │   └── database.js
│   │   ├── kafka/
│   │   │   └── producer.js
│   │   └── handlers/
│   │       └── appointmentHandlers.js
│   └── package.json
│
├── notification-service/
│   ├── src/
│   │   ├── index.js
│   │   ├── server.js
│   │   ├── db/
│   │   │   └── database.js
│   │   ├── kafka/
│   │   │   └── consumer.js
│   │   └── handlers/
│   │       └── notificationHandlers.js
│   └── package.json
│
├── proto/
│   ├── patient.proto
│   ├── appointment.proto
│   └── notification.proto
│
├── docker-compose.yml
└── README.md
```

---

## Dépendances npm par service

### API Gateway
```json
{
  "@grpc/grpc-js": "^1.10.0",
  "@grpc/proto-loader": "^0.7.0",
  "express": "^4.18.0",
  "graphql": "^16.0.0",
  "express-graphql": "^0.12.0",
  "uuid": "^9.0.0"
}
```

### Patient Service & Appointment Service
```json
{
  "@grpc/grpc-js": "^1.10.0",
  "@grpc/proto-loader": "^0.7.0",
  "better-sqlite3": "^9.0.0",
  "kafkajs": "^2.2.0",
  "uuid": "^9.0.0"
}
```

### Notification Service
```json
{
  "@grpc/grpc-js": "^1.10.0",
  "@grpc/proto-loader": "^0.7.0",
  "rxdb": "^15.0.0",
  "kafkajs": "^2.2.0",
  "uuid": "^9.0.0"
}
```

---

## Docker Compose (Kafka + Zookeeper)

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

## Gestion des erreurs — règles minimales

Chaque service gRPC doit retourner des erreurs structurées avec les codes gRPC standards :

| Situation | Code gRPC |
|---|---|
| Ressource non trouvée | `NOT_FOUND` |
| Données invalides | `INVALID_ARGUMENT` |
| Erreur interne | `INTERNAL` |
| Ressource déjà existante | `ALREADY_EXISTS` |

Exemple dans un handler gRPC :
```javascript
if (!patient) {
  callback({
    code: grpc.status.NOT_FOUND,
    message: `Patient with id ${id} not found`
  });
  return;
}
```

---

## Scénarios de démonstration

### Scénario 1 — Inscription et prise de RDV
1. `POST /api/patients` → créer un patient
2. `POST /api/appointments` → créer un RDV pour ce patient
3. `GET /api/patients/:id/notifications` → vérifier la notification générée automatiquement

### Scénario 2 — Requête GraphQL combinée
```graphql
query {
  patient(id: "xxx") {
    firstName
    lastName
    appointments { doctorName appointmentDate status }
    notifications { message read }
  }
}
```

### Scénario 3 — Annulation et notification
1. `PUT /api/appointments/:id/cancel` → annuler le RDV
2. `GET /api/patients/:id/notifications` → voir la notification d'annulation

---

## README obligatoire — sections à inclure

1. Description du projet
2. Architecture (schéma textuel ou image)
3. Prérequis (Node.js, Docker)
4. Instructions d'installation
5. Instructions de lancement (ordre des services)
6. Description des endpoints REST avec exemples `curl`
7. Description du schéma GraphQL avec exemples de requêtes
8. Description des fichiers `.proto`
9. Description des topics Kafka
10. Description des bases de données

---

## Points d'attention pour la note

- **gRPC (5 pts)** : Les fichiers `.proto` doivent être bien définis, partagés entre services, et les appels doivent être fonctionnels de bout en bout.
- **REST (3 pts)** : Les endpoints doivent être testables avec `curl` ou Postman.
- **GraphQL (3 pts)** : Le schéma doit justifier l'usage de GraphQL (requêtes flexibles multi-entités).
- **Kafka (3 pts)** : L'usage de Kafka doit être motivé métier (pas artificiel). Décrire précisément les topics, producteurs, consommateurs et messages.
- **GitHub** : Commits réguliers, messages clairs, branches par fonctionnalité, contributions équilibrées.
- **Optionnel** : Docker Compose pour tout l'environnement → bonus originalité/collaboration.
