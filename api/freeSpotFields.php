<?php

function freeSpotOptionalFields(array $data): array
{
    $fields = [];
    foreach (['budget_type', 'budget_min', 'budget_max', 'duration_info', 'capacity', 'tech_status', 'tech_notes', 'booking_contact_user_id', 'street', 'plz', 'lat', 'lng'] as $field) {
        if (!array_key_exists($field, $data)) {
            continue;
        }
        $value = $data[$field];
        if ($value === null || $value === '') {
            $fields[$field] = null;
            continue;
        }
        if (!is_scalar($value)) {
            throw new InvalidArgumentException("Ungültiger Wert für $field");
        }
        if ($field === 'budget_type' && !in_array($value, ['free', 'fixed', 'range'], true)
            || $field === 'tech_status' && !in_array($value, ['available', 'partial', 'none'], true)) {
            throw new InvalidArgumentException("Ungültiger Wert für $field");
        }
        if (in_array($field, ['budget_min', 'budget_max'], true)
            && (!is_numeric($value) || (float)$value < 0 || (float)$value > 9999999999.99)) {
            throw new InvalidArgumentException("Ungültiger Wert für $field");
        }
        if ($field === 'capacity'
            && (!preg_match('/^\d+$/', (string)$value) || (float)$value > 4294967295)) {
            throw new InvalidArgumentException("Ungültiger Wert für $field");
        }
        if (in_array($field, ['lat', 'lng'], true)
            && (!is_numeric($value) || !is_finite((float)$value) || abs((float)$value) > ($field === 'lat' ? 90 : 180))) {
            throw new InvalidArgumentException("Ungültiger Wert für $field");
        }
        $maxLengths = ['duration_info' => 255, 'booking_contact_user_id' => 128, 'street' => 255, 'plz' => 32];
        if (isset($maxLengths[$field])
            && preg_match_all('/./us', (string)$value) > $maxLengths[$field]) {
            throw new InvalidArgumentException("Wert für $field ist zu lang");
        }
        $fields[$field] = $value;
    }
    return $fields;
}
