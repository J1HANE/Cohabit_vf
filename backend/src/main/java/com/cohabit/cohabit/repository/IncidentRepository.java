package com.cohabit.cohabit.repository;

import com.cohabit.cohabit.entity.Incident;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface IncidentRepository extends JpaRepository<Incident, Long> {
    List<Incident> findByHouseholdIdOrderByCreatedAtDescIdDesc(Long householdId);
    Optional<Incident> findByIdAndHouseholdId(Long id, Long householdId);
}
