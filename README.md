# Clinic Appointment & Prescription System

## 1. Description du projet

Application de gestion de rendez-vous et notifications pour une clinique médicale, construite en architecture microservices Node.js.

Le système permet de :
- Gérer les profils patients (création, consultation, modification, suppression)
- Gérer les rendez-vous médicaux (création, annulation, consultation)
- Recevoir automatiquement des notifications lors de la création ou annulation d'un rendez-vous

---

## 2. Architecture

```
Client (REST / GraphQL)
        │
        ▼
   API Gateway (port 3000)  ◄──── REST + GraphQL (HTTP/1.1 · JSON)
        │
        ├──── gRPC :50051 ──► Patient Service      ──► SQLite3 (patients.db)
        ├──── gRPC :50052 ──► Appointment Service  ──► SQLite3 (appointments.db)
        └──── gRPC :50053 ──► Notification Service ──► RxDB / LokiJS (notifications.db)

Appointment Service ──► Kafka (appointment.created / appointment.cancelled) ──► Notification Service
```

---

## 3. Prérequis

- **Node.js** v18 ou supérieur
- **Docker** et **Docker Compose** (pour Kafka et Zookeeper)
- **npm** v9 ou supérieur

---

## 4. Instructions d'installation

Installer les dépendances de chaque service :

```bash
cd api-gateway && npm install
cd ../patient-service && npm install
cd ../appointment-service && npm install
cd ../notification-service && npm install
```

---

## 5. Instructions de lancement

Respecter l'ordre suivant :

**Étape 1 — Démarrer Kafka et Zookeeper**
```bash
docker-compose up -d
```

**Étape 2 — Démarrer le Patient Service**
```bash
cd patient-service && npm start
# Écoute sur gRPC :50051
```

**Étape 3 — Démarrer l'Appointment Service**
```bash
cd appointment-service && npm start
# Écoute sur gRPC :50052
```

**Étape 4 — Démarrer le Notification Service**
```bash
cd notification-service && npm start
# Écoute sur gRPC :50053
```

**Étape 5 — Démarrer l'API Gateway**
```bash
cd api-gateway && npm start
# Écoute sur HTTP :3000
# GraphQL disponible sur http://localhost:3000/graphql
```

---

## 6. Endpoints REST avec exemples curl

### Patients

**Créer un patient**
```bash
curl -X POST http://localhost:3000/api/patients \
  -H "Content-Type: application/json" \
  -d '{"first_name":"Jean","last_name":"Dupont","email":"jean.dupont@email.com","phone":"0612345678","date_of_birth":"1985-03-15"}'
```

**Lister tous les patients**
```bash
curl http://localhost:3000/api/patients
```

**Consulter un patient**
```bash
curl http://localhost:3000/api/patients/<id>
```

**Modifier un patient**
```bash
curl -X PUT http://localhost:3000/api/patients/<id> \
  -H "Content-Type: application/json" \
  -d '{"first_name":"Jean","last_name":"Martin","phone":"0698765432"}'
```

**Supprimer un patient**
```bash
curl -X DELETE http://localhost:3000/api/patients/<id>
```

### Appointments

**Créer un rendez-vous**
```bash
curl -X POST http://localhost:3000/api/appointments \
  -H "Content-Type: application/json" \
  -d '{"patient_id":"<id>","doctor_name":"Dr. Martin","appointment_date":"2026-06-10T09:00:00","reason":"Consultation générale"}'
```

**Lister tous les rendez-vous**
```bash
curl http://localhost:3000/api/appointments
```

**Lister les rendez-vous par statut**
```bash
curl "http://localhost:3000/api/appointments?status=scheduled"
```

**Consulter un rendez-vous**
```bash
curl http://localhost:3000/api/appointments/<id>
```

**Annuler un rendez-vous**
```bash
curl -X PUT http://localhost:3000/api/appointments/<id>/cancel
```

**Rendez-vous d'un patient**
```bash
curl http://localhost:3000/api/patients/<id>/appointments
```

### Notifications

**Notifications d'un patient**
```bash
curl http://localhost:3000/api/patients/<id>/notifications
```

**Marquer une notification comme lue**
```bash
curl -X PUT http://localhost:3000/api/notifications/<id>/read
```

---

## 7. Schéma GraphQL et exemples de requêtes

L'interface GraphiQL est disponible sur `http://localhost:3000/graphql`.

**Justification de GraphQL** : en une seule requête, le client peut récupérer le profil complet d'un patient avec ses rendez-vous et ses notifications, en demandant exactement les champs souhaités — ce qui est impossible avec REST sans plusieurs appels.

### Queries

**Récupérer un patient avec ses rendez-vous et notifications**
```graphql
query {
  patient(id: "abc123") {
    firstName
    lastName
    email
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

**Lister tous les patients**
```graphql
query {
  patients(limit: 10, offset: 0) {
    id
    firstName
    lastName
    email
  }
}
```

**Lister les rendez-vous par statut**
```graphql
query {
  appointments(status: "scheduled") {
    id
    doctorName
    appointmentDate
    patientId
  }
}
```

**Notifications d'un patient**
```graphql
query {
  patientNotifications(patientId: "abc123") {
    id
    type
    message
    read
    createdAt
  }
}
```

### Mutations

**Créer un patient**
```graphql
mutation {
  createPatient(
    firstName: "Jean"
    lastName: "Dupont"
    email: "jean.dupont@email.com"
    phone: "0612345678"
    dateOfBirth: "1985-03-15"
  ) {
    id
    firstName
    lastName
  }
}
```

**Créer un rendez-vous**
```graphql
mutation {
  createAppointment(
    patientId: "abc123"
    doctorName: "Dr. Martin"
    appointmentDate: "2026-06-10T09:00:00"
    reason: "Consultation générale"
  ) {
    id
    status
  }
}
```

**Annuler un rendez-vous**
```graphql
mutation {
  cancelAppointment(id: "rdv123") {
    id
    status
  }
}
```

**Marquer une notification comme lue**
```graphql
mutation {
  markNotificationAsRead(id: "notif123") {
    id
    read
  }
}
```

---

## 8. Fichiers `.proto`

Les fichiers proto sont dans le dossier `/proto` et sont partagés entre l'API Gateway et les microservices.

### `patient.proto` — port 50051
Définit le service `PatientService` avec 5 méthodes :

| Méthode | Requête | Réponse |
|---|---|---|
| `CreatePatient` | `CreatePatientRequest` | `PatientResponse` |
| `GetPatient` | `GetPatientRequest` | `PatientResponse` |
| `UpdatePatient` | `UpdatePatientRequest` | `PatientResponse` |
| `DeletePatient` | `DeletePatientRequest` | `DeletePatientResponse` |
| `ListPatients` | `ListPatientsRequest` | `ListPatientsResponse` |

### `appointment.proto` — port 50052
Définit le service `AppointmentService` avec 5 méthodes :

| Méthode | Requête | Réponse |
|---|---|---|
| `CreateAppointment` | `CreateAppointmentRequest` | `AppointmentResponse` |
| `GetAppointment` | `GetAppointmentRequest` | `AppointmentResponse` |
| `CancelAppointment` | `CancelAppointmentRequest` | `AppointmentResponse` |
| `ListAppointmentsByPatient` | `ListAppointmentsByPatientRequest` | `ListAppointmentsResponse` |
| `ListAllAppointments` | `ListAllAppointmentsRequest` | `ListAppointmentsResponse` |

### `notification.proto` — port 50053
Définit le service `NotificationService` avec 2 méthodes :

| Méthode | Requête | Réponse |
|---|---|---|
| `GetNotificationsByPatient` | `GetNotificationsRequest` | `NotificationsResponse` |
| `MarkAsRead` | `MarkAsReadRequest` | `NotificationResponse` |

---

## 9. Topics Kafka

Kafka tourne sur `localhost:9092`. Les topics sont créés automatiquement au démarrage.

| Topic | Producteur | Consommateur | Déclencheur |
|---|---|---|---|
| `appointment.created` | Appointment Service | Notification Service | Création d'un rendez-vous |
| `appointment.cancelled` | Appointment Service | Notification Service | Annulation d'un rendez-vous |

### Format des messages

**`appointment.created`**
```json
{
  "appointmentId": "uuid",
  "patientId": "uuid",
  "doctorName": "Dr. Martin",
  "appointmentDate": "2026-06-10T09:00:00",
  "reason": "Consultation générale",
  "timestamp": "2026-05-18T10:00:00.000Z"
}
```

**`appointment.cancelled`**
```json
{
  "appointmentId": "uuid",
  "patientId": "uuid",
  "doctorName": "Dr. Martin",
  "appointmentDate": "2026-06-10T09:00:00",
  "timestamp": "2026-05-18T10:00:00.000Z"
}
```

### Scénario complet

1. `POST /api/appointments` → API Gateway appelle Appointment Service en gRPC
2. Appointment Service enregistre le RDV dans SQLite3
3. Appointment Service publie sur `appointment.created`
4. Notification Service consomme le message
5. Notification Service crée une notification dans RxDB
6. `GET /api/patients/:id/notifications` → le client consulte la notification

---

## 10. Bases de données

### Patient Service — SQLite3 (`patients.db`)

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

### Appointment Service — SQLite3 (`appointments.db`)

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

### Notification Service — RxDB avec LokiJS (`notifications.db`)

Collection `notifications` :

| Champ | Type | Description |
|---|---|---|
| `id` | string (PK) | Identifiant unique |
| `patient_id` | string | Référence au patient |
| `type` | string | `appointment_created` ou `appointment_cancelled` |
| `message` | string | Message lisible généré automatiquement |
| `appointment_id` | string | Référence au rendez-vous |
| `read` | boolean | Lu ou non (défaut : false) |
| `created_at` | string | Date ISO 8601 |

Messages générés automatiquement :
- Création : `"Votre rendez-vous avec Dr. {doctorName} est confirmé pour le {appointmentDate}."`
- Annulation : `"Votre rendez-vous avec Dr. {doctorName} prévu le {appointmentDate} a été annulé."`
