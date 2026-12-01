package com.cohabit.cohabit.controller;

import com.cohabit.cohabit.entity.User;
import com.cohabit.cohabit.service.ExpenseAutomationService;
import com.cohabit.cohabit.service.ExpenseAutomationScheduler;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

@RestController
@RequestMapping("/api/expense-automation")
public class ExpenseAutomationController {
    private final ExpenseAutomationService service;

    public ExpenseAutomationController(ExpenseAutomationService service) {
        this.service = service;
    }

    @GetMapping("/plans")
    public List<ExpenseAutomationService.Plan> plans(@AuthenticationPrincipal User actor) {
        return service.plans(actor.getId());
    }

    @PostMapping("/plans")
    public void create(@AuthenticationPrincipal User actor, @Valid @RequestBody ExpenseAutomationService.PlanInput input) {
        service.savePlan(actor.getId(), null, input, today());
    }

    @PutMapping("/plans/{id}")
    public void update(@AuthenticationPrincipal User actor, @PathVariable long id,
                       @Valid @RequestBody ExpenseAutomationService.PlanInput input) {
        service.savePlan(actor.getId(), id, input, today());
    }

    @GetMapping("/bills")
    public List<ExpenseAutomationService.Bill> bills(@AuthenticationPrincipal User actor) {
        return service.bills(actor.getId());
    }

    @PostMapping("/bills/{id}/pay")
    public Map<String, Long> pay(@AuthenticationPrincipal User actor, @PathVariable long id) {
        return Map.of("expenseId", service.pay(actor.getId(), id, today()));
    }

    @GetMapping("/reports")
    public List<ExpenseAutomationService.Report> reports(@AuthenticationPrincipal User actor) {
        return service.reports(actor.getId());
    }

    @ExceptionHandler(IllegalArgumentException.class)
    public ResponseEntity<Map<String, String>> invalid(IllegalArgumentException exception) {
        return ResponseEntity.badRequest().body(Map.of("error", exception.getMessage()));
    }

    private LocalDate today() {
        return LocalDate.now(ExpenseAutomationScheduler.ZONE);
    }
}
