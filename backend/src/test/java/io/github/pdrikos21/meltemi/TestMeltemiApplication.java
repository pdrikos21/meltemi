package io.github.pdrikos21.meltemi;

import org.springframework.boot.SpringApplication;

public class TestMeltemiApplication {

	public static void main(String[] args) {
		SpringApplication.from(MeltemiApplication::main).with(TestcontainersConfiguration.class).run(args);
	}

}
