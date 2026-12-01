package com.cohabit.cohabit.service;

import com.cohabit.cohabit.entity.Incident;
import com.cohabit.cohabit.entity.Incident.Category;
import com.cohabit.cohabit.entity.Incident.Priority;
import com.cohabit.cohabit.entity.Incident.Status;
import com.cohabit.cohabit.entity.User;
import com.cohabit.cohabit.repository.IncidentRepository;
import org.springframework.http.HttpStatus;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.server.ResponseStatusException;

import java.util.List;

@Service
public class IncidentService {
    private final IncidentRepository repository;

    public IncidentService(IncidentRepository repository) {
        this.repository = repository;
    }

    @Transactional(readOnly = true)
    public List<Incident> list(User actor) {
        return repository.findByHouseholdIdOrderByCreatedAtDescIdDesc(requireHousehold(actor));
    }

    @Transactional
    public Incident create(User actor, String title, String description, Category category, Priority priority) {
        return repository.save(new Incident(requireHousehold(actor), title.strip(), description.strip(), category, priority));
    }

    @Transactional
    public Incident updateStatus(User actor, Long id, Status status) {
        Incident incident = repository.findByIdAndHouseholdId(id, requireHousehold(actor))
                .orElseThrow(() -> new ResponseStatusException(HttpStatus.NOT_FOUND, "Incident introuvable."));
        incident.setStatus(status);
        return incident;
    }

    private Long requireHousehold(User actor) {
        if (actor == null) {
            throw new ResponseStatusException(HttpStatus.UNAUTHORIZED, "Connexion requise.");
        }
        Long householdId = actor.getHouseholdId();
        if (householdId == null) {
            throw new ResponseStatusException(HttpStatus.FORBIDDEN, "Vous devez rejoindre une colocation.");
        }
        return householdId;
    }
}
