<?php

const RESERVATION_ALMOST_SOLD_OUT_PERCENT = 80;
const RESERVATION_OCCUPIED_STATUSES_SQL = "'RESERVED', 'PAID', 'CHECKED_IN', 'CHECKED_OUT'";

function reservationCapacity($eventData)
{
    $value = $eventData['promotionData']['ticketCapacity'] ?? null;
    if ($value === null || $value === '') {
        return null;
    }
    if ((!is_string($value) && !is_int($value))
        || !preg_match('/^[0-9]{1,10}$/D', (string)$value)
        || (float)$value < 1 || (float)$value > 4294967295) {
        throw new InvalidArgumentException('Das Kontingent muss eine positive ganze Zahl sein.');
    }
    return (int)$value;
}

function reservedTicketCount($pdo, $eventId)
{
    $stmt = $pdo->prepare("
        SELECT COALESCE(SUM(quantity), 0)
        FROM gigsda_event_reservations
        WHERE BINARY event_id = BINARY :event_id
          AND status IN (" . RESERVATION_OCCUPIED_STATUSES_SQL . ")
    ");
    $stmt->execute([':event_id' => $eventId]);
    return (int)$stmt->fetchColumn();
}

function reservationAvailability($capacity, $reservedTickets)
{
    $remaining = $capacity === null ? null : max(0, $capacity - $reservedTickets);
    $status = null;
    if ($capacity !== null) {
        if ($remaining === 0) {
            $status = 'Ausverkauft';
        } elseif ($reservedTickets * 100 >= $capacity * RESERVATION_ALMOST_SOLD_OUT_PERCENT) {
            $status = 'Fast ausverkauft';
        } else {
            $status = 'Verfügbar';
        }
    }
    return [
        'capacity' => $capacity,
        'reservedTickets' => $reservedTickets,
        'remaining' => $remaining,
        'status' => $status
    ];
}
