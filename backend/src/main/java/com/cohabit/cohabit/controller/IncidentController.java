package com.cohabit.cohabit.controller;

import com.cohabit.cohabit.entity.Incident;
import com.cohabit.cohabit.entity.Incident.Category;
import com.cohabit.cohabit.entity.Incident.Priority;
import com.cohabit.cohabit.entity.Incident.Status;
import com.cohabit.cohabit.entity.User;
import com.cohabit.cohabit.service.IncidentService;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.MethodArgumentNotValidException;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/incidents")
public class IncidentController {
    private final IncidentService service;

    public IncidentController(IncidentService service) {
        this.service = service;
    }

    public record CreateIncident(
            @NotBlank(message = "Saisissez un titre.") @Size(max = 160, message = "Le titre est limité à 160 caractères.") String title,
            @NotBlank(message = "Saisissez une description.") @Size(max = 4000, message = "La description est limitée à 4 000 caractères.") String description,
            @NotNull(message = "Choisissez une catégorie.") Category category,
            @NotNull(message = "Choisissez une priorité.") Priority priority
    ) {}

    public record UpdateStatus(@NotNull(message = "Choisissez un statut.") Status status) {}

    @GetMapping
    public List<Incident> list(@AuthenticationPrincipal User actor) {
        return service.list(actor);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    public Incident create(@AuthenticationPrincipal User actor, @Valid @RequestBody CreateIncident input) {
        return service.create(actor, input.title(), input.description(), input.category(), input.priority());
    }

    @PutMapping("/{id}/status")
    public Incident updateStatus(
            @AuthenticationPrincipal User actor, @PathVariable Long id, @Valid @RequestBody UpdateStatus input
    ) {
        return service.updateStatus(actor, id, input.status());
    }

    @ExceptionHandler(MethodArgumentNotValidException.class)
    public ResponseEntity<Map<String, String>> handleValidation(MethodArgumentNotValidException exception) {
        String message = exception.getBindingResult().getFieldErrors().stream()
                .map(error -> error.getDefaultMessage())
                .collect(Collectors.joining(" "));
        return ResponseEntity.badRequest().body(Map.of("error", message));
    }

    @ExceptionHandler(HttpMessageNotReadableException.class)
    public ResponseEntity<Map<String, String>> handleUnreadableBody() {
        return ResponseEntity.badRequest().body(Map.of("error", "Les données de l’incident sont invalides."));
    }

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, String>> handleResponseStatus(ResponseStatusException exception) {
        return ResponseEntity.status(exception.getStatusCode()).body(Map.of("error", exception.getReason()));
    }
}
